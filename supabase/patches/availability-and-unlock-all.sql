-- GalliRent: availability window on posts + "one ad unlocks every private detail".
-- Safe to re-run: every statement is idempotent.

-- ---------------------------------------------------------------------------
-- 1. Availability: "ready now" or a concrete date
-- ---------------------------------------------------------------------------
alter table public.listings
  add column if not exists available_now boolean not null default true;

alter table public.listings
  add column if not exists available_from date;

comment on column public.listings.available_now is
  'True when the property is vacant and ready for a tenant today.';
comment on column public.listings.available_from is
  'First date the property can be handed over; only meaningful when available_now is false.';

-- ---------------------------------------------------------------------------
-- 2. Feed view exposes the availability window
-- ---------------------------------------------------------------------------
create or replace view public.listing_feed
with (security_barrier = true) as
select
  l.id,
  l.property_type,
  l.title,
  l.photo_paths,
  l.approx_landmark,
  l.area,
  l.city,
  l.expected_rent,
  l.deposit,
  l.notes,
  l.status,
  l.created_at,
  l.expires_at,
  l.last_vacant_confirmed_at,
  l.location_precision_m,
  l.view_count,
  l.available_now,
  l.available_from
from public.listings l
where l.status = 'ACTIVE'
  and l.expires_at > now()
  and not exists (
    select 1 from public.profiles p
    where p.id = l.uploader_id and p.wallet_frozen
  );

grant select on public.listing_feed to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. create_listing gains the two availability arguments (defaulted, so older
--    app builds keep working)
-- ---------------------------------------------------------------------------
create or replace function public.create_listing(
  p_draft_id uuid,
  p_photo_paths text[],
  p_property_type text,
  p_title text,
  p_approx_landmark text,
  p_area text,
  p_city text,
  p_exact_lat numeric,
  p_exact_lng numeric,
  p_owner_name text,
  p_owner_phone text,
  p_expected_rent numeric,
  p_deposit numeric,
  p_notes text,
  p_available_now boolean default true,
  p_available_from date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_user uuid := auth.uid();
  v_type public.property_type;
  v_listing public.listings;
  v_phone text;
  v_approx text;
  v_ttl integer;
  v_settings public.app_settings;
  v_available_now boolean := coalesce(p_available_now, true);
  v_available_from date := p_available_from;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if exists (select 1 from public.profiles where id = v_user and wallet_frozen) then
    raise exception 'Your wallet is frozen. Contact support.';
  end if;
  if coalesce(array_length(p_photo_paths, 1), 0) not between 1 and 10 then
    raise exception 'Upload between 1 and 10 photos';
  end if;
  if exists (
    select 1
    from unnest(p_photo_paths) as t(photo_path)
    where photo_path !~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9]{1,2}\.jpg$'
       or split_part(photo_path, '/', 1) <> v_user::text
       or split_part(photo_path, '/', 2) <> p_draft_id::text
  ) then
    raise exception 'Invalid photo storage path';
  end if;
  if (select count(distinct photo_path) from unnest(p_photo_paths) as t(photo_path)) <> array_length(p_photo_paths, 1) then
    raise exception 'Duplicate photo paths are not allowed';
  end if;

  begin
    v_type := upper(coalesce(p_property_type, ''))::public.property_type;
  exception when others then
    raise exception 'Invalid property type';
  end;

  v_phone := regexp_replace(coalesce(p_owner_phone, ''), '[^0-9]', '', 'g');
  if length(v_phone) = 12 and left(v_phone, 2) = '91' then
    v_phone := substring(v_phone from 3);
  end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'Owner phone must be a valid 10-digit Indian mobile number';
  end if;
  if p_exact_lat is null or p_exact_lng is null or p_exact_lat not between -90 and 90 or p_exact_lng not between -180 and 180 then
    raise exception 'Select a valid map location';
  end if;
  if coalesce(p_expected_rent, 0) <= 0 or coalesce(p_deposit, 0) < 0 then
    raise exception 'Enter a valid rent and deposit';
  end if;
  if char_length(trim(coalesce(p_title, ''))) < 3 or char_length(trim(coalesce(p_owner_name, ''))) < 2 then
    raise exception 'Title and owner name are required';
  end if;

  -- Availability window
  if v_available_now then
    v_available_from := null;
  else
    if v_available_from is null then
      raise exception 'Pick the date this property becomes available';
    end if;
    if v_available_from < current_date then
      raise exception 'Availability date cannot be in the past';
    end if;
    if v_available_from > current_date + 365 then
      raise exception 'Availability date is too far in the future';
    end if;
  end if;

  v_approx := trim(coalesce(p_approx_landmark, ''));
  if position('radius' in lower(v_approx)) > 0 then
    v_approx := trim(split_part(v_approx, ',', 1));
  end if;
  v_approx := left(nullif(v_approx, ''), 120);
  if v_approx is null then
    raise exception 'Approximate landmark is required';
  end if;
  v_approx := v_approx || ', ~500 m radius';

  select * into v_settings from public.app_settings where id = 'global';
  v_ttl := v_settings.listing_ttl_days;

  insert into public.listings (
    uploader_id, draft_id, property_type, title, photo_paths,
    approx_landmark, area, city, exact_lat, exact_lng,
    owner_name, owner_phone, expected_rent, deposit, notes,
    status, is_verified, expires_at, last_vacant_confirmed_at,
    available_now, available_from
  ) values (
    v_user, p_draft_id, v_type, trim(p_title), p_photo_paths,
    v_approx, nullif(trim(coalesce(p_area, '')), ''), nullif(trim(coalesce(p_city, '')), ''),
    p_exact_lat, p_exact_lng,
    trim(p_owner_name), v_phone, p_expected_rent, coalesce(p_deposit, 0),
    left(coalesce(p_notes, ''), 1000),
    'PENDING_REVIEW', false, now() + make_interval(days => v_ttl), now(),
    v_available_now, v_available_from
  )
  on conflict (uploader_id, draft_id) do nothing;

  select * into v_listing
  from public.listings
  where uploader_id = v_user and draft_id = p_draft_id;

  perform public._grant_post_reward(v_user, v_listing.id, p_draft_id);

  return jsonb_build_object('ok', true, 'server_now', now(), 'listing', to_jsonb(v_listing));
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 4. One rewarded ad (or Premium) reveals everything private: owner contact
--    AND the exact pin, for the same unlock_duration_minutes window.
-- ---------------------------------------------------------------------------
create or replace function public.unlock_listing_details(
  p_post_id uuid,
  p_reward_nonce text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_user uuid := auth.uid();
  v_res jsonb;
  v_listing public.listings;
  v_expires timestamptz;
  v_source text;
  v_secret jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  -- Contact unlock runs the full verified-reward path (SSV consumption,
  -- repeat detection, one-time uploader credit).
  v_res := public._unlock_post_feature(p_post_id, 'CONTACT', p_reward_nonce);

  if not coalesce((v_res->>'ok')::boolean, false) then
    return v_res;
  end if;

  select * into v_listing from public.listings where id = p_post_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'Listing not found.');
  end if;

  v_expires := nullif(v_res->>'expires_at', '')::timestamptz;
  v_source := coalesce(v_res->>'source', 'AD');

  -- Timed unlock: mirror the same expiry onto LOCATION so the seeker never has
  -- to watch a second ad for the address. Premium (expires_at null) needs no
  -- row because access is derived from the entitlement.
  if v_expires is not null and v_expires > now() then
    insert into public.post_unlocks (
      seeker_user_id, listing_id, unlock_type, source,
      first_unlocked_at, last_unlocked_at, expires_at,
      reward_credited, reward_amount, last_reward_nonce
    ) values (
      v_user, p_post_id, 'LOCATION', v_source::public.unlock_source,
      now(), now(), v_expires,
      true, 0.00, null   -- last_reward_nonce is unique: the nonce belongs to the CONTACT row
    )
    on conflict (seeker_user_id, listing_id, unlock_type) do update
      set expires_at = greatest(public.post_unlocks.expires_at, excluded.expires_at),
          last_unlocked_at = now(),
          updated_at = now();
  end if;

  v_secret := public._listing_secret_json(v_listing, 'CONTACT')
              || public._listing_secret_json(v_listing, 'LOCATION');

  return v_res || jsonb_build_object(
    'secret', v_secret,
    'unlock_type', 'ALL',
    'exact_unlocked', true
  );
end;
$fn$;

grant execute on function public.unlock_listing_details(uuid, text) to authenticated;

comment on function public.unlock_listing_details(uuid, text) is
  'One verified ad unlock that reveals owner contact and the exact pin together.';

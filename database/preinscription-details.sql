ALTER TABLE seven_pre.requests ADD COLUMN details jsonb;
ALTER TABLE seven_pre.requests ADD CONSTRAINT request_details_object CHECK (details IS NULL OR (jsonb_typeof(details)='object' AND octet_length(details::text)<=14000));
CREATE OR REPLACE FUNCTION seven_pre.dispatch(action text, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
 actor uuid:=auth.uid(); target uuid; w public.workshops%rowtype;
 r seven_pre.requests%rowtype; result jsonb; n integer; m integer; s text;
 permissions seven_admin.access%rowtype;
begin
 if actor is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null and not is_anonymous) then
  raise exception 'Accede con una cuenta y un correo confirmado.' using errcode='42501';
 end if;
 if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>16000 then raise exception 'Datos no válidos.' using errcode='22023'; end if;
 if action in ('admin_list','admin_save','event_save') then
  select * into permissions from seven_admin.access where user_id=actor for share;
  if permissions.user_id is null or not ('workshops'=any(permissions.permissions)) then raise exception 'Sin permiso para gestionar talleres.' using errcode='42501'; end if;
 end if;
 if action='mine' then
  select coalesce(jsonb_agg(to_jsonb(t)),'[]') into result from (
   select w.id,w.title,w.starts_at,w.location,w.capacity,e.is_open,r.id as request_id,r.participants,r.minors,r.status,r.updated_at,r.details
   from public.workshops w join seven_pre.events e on e.workshop_id=w.id
   left join seven_pre.requests r on r.workshop_id=w.id and r.user_id=actor
   where w.is_published or r.id is not null order by w.created_at,w.id
  )t; return result;
 elsif action='admin_list' then
  select coalesce(jsonb_agg(to_jsonb(t)),'[]') into result from (
   select r.*,w.title,w.starts_at,w.capacity,p.full_name,u.email
   from seven_pre.requests r join public.workshops w on w.id=r.workshop_id
   join public.profiles p on p.user_id=r.user_id join auth.users u on u.id=r.user_id
   where p.full_name ilike '%'||left(coalesce(payload->>'search',''),120)||'%' or w.title ilike '%'||left(coalesce(payload->>'search',''),120)||'%'
   order by r.created_at,r.id limit 50 offset greatest(0,least(100000,coalesce((payload->>'offset')::integer,0)))
  )t; return result;
 end if;
 if action in ('submit','update','cancel','event_save') then target:=(payload->>'workshop_id')::uuid;
 elsif action='admin_save' then select workshop_id into target from seven_pre.requests where id=(payload->>'id')::uuid;
 else raise exception 'Operación no válida.' using errcode='22023'; end if;
 -- A shared workshop lock serializes every allocation and capacity edit.
 select * into w from public.workshops where id=target for update;
 if w.id is null then raise exception 'Taller no disponible.' using errcode='22023'; end if;
 if action='event_save' then
  insert into seven_pre.events(workshop_id,is_open) values(target,(payload->>'is_open')::boolean)
  on conflict(workshop_id) do update set is_open=excluded.is_open;
  insert into seven_admin.audit(actor,action,target,details) values(actor,'prereg_open',target,jsonb_build_object('open',payload->'is_open'));
 elsif action in ('submit','update') then
  if not w.is_published or not exists(select 1 from seven_pre.events where workshop_id=target and is_open) then raise exception 'La preinscripción está cerrada.' using errcode='22023'; end if;
  if payload->>'accepted' is distinct from 'true' then raise exception 'Acepta la información de preinscripción.' using errcode='22023'; end if;

  if jsonb_typeof(payload->'details') is distinct from 'object' then raise exception 'Completa los datos de la preinscripción.' using errcode='22023'; end if;
  if char_length(trim(coalesce(payload#>>'{details,contact_name}','')))<2 or char_length(payload#>>'{details,contact_name}')>120
    or char_length(trim(coalesce(payload#>>'{details,phone}','')))<6 or char_length(payload#>>'{details,phone}')>30 then
    raise exception 'Revisa el nombre y teléfono de contacto.' using errcode='22023'; end if;
  if jsonb_typeof(payload#>'{details,attendees}') is distinct from 'array' then raise exception 'Añade los participantes.' using errcode='22023'; end if;
  n:=jsonb_array_length(payload#>'{details,attendees}');
  if n<1 or n>30 then raise exception 'Indica entre 1 y 30 participantes.' using errcode='22023'; end if;
  if exists(select 1 from jsonb_array_elements(payload#>'{details,attendees}') a
    where jsonb_typeof(a)<>'object' or char_length(trim(coalesce(a->>'name','')))<1 or char_length(a->>'name')>80
    or coalesce(a->>'age','') !~ '^[0-9]{1,3}
  if n is null or m is null or n<1 or n>30 or m<0 or m>n then raise exception 'Revisa el número de participantes.' using errcode='22023'; end if;
  select * into r from seven_pre.requests where workshop_id=target and user_id=actor for update;
  if action='update' then
    if r.id is null or r.status='cancelled' then raise exception 'No hay solicitud activa para actualizar.' using errcode='22023'; end if;
    if r.updated_at is distinct from (payload->>'expected_updated_at')::timestamptz then raise exception 'La solicitud ha cambiado. Actualiza antes de guardar.' using errcode='40001'; end if;
    if r.status='confirmed' and n<>r.participants then raise exception 'Contacta con la organización para cambiar el número de plazas confirmadas.' using errcode='22023'; end if;
    update seven_pre.requests set participants=n,minors=m,details=payload->'details',privacy_accepted_at=clock_timestamp(),updated_at=clock_timestamp() where id=r.id;
    return jsonb_build_object('ok',true);
  end if;
  if r.id is not null and r.status<>'cancelled' then return jsonb_build_object('ok',true,'already_exists',true); end if;
  insert into seven_pre.requests(workshop_id,user_id,participants,minors,details) values(target,actor,n,m,payload->'details')
  on conflict(workshop_id,user_id) do update set participants=excluded.participants,minors=excluded.minors,details=excluded.details,status='pending',privacy_accepted_at=clock_timestamp(),updated_at=clock_timestamp();
 elsif action='cancel' then
  update seven_pre.requests set status='cancelled',updated_at=clock_timestamp() where workshop_id=target and user_id=actor;
 elsif action='admin_save' then
  select * into r from seven_pre.requests where id=(payload->>'id')::uuid for update;
  if r.updated_at is distinct from (payload->>'expected_updated_at')::timestamptz then raise exception 'La solicitud ha cambiado. Actualiza antes de guardar.' using errcode='40001'; end if;
  s:=payload->>'status';
  if s is null or s not in ('pending','confirmed','waitlist','cancelled') then raise exception 'Estado no válido.' using errcode='22023'; end if;
  if s='confirmed' then
   if w.starts_at is null or w.capacity is null then raise exception 'Confirma primero la fecha y el aforo del taller.' using errcode='22023'; end if;
   select coalesce(sum(participants),0) into n from seven_pre.requests where workshop_id=target and status='confirmed' and id<>r.id;
   n:=n+(select count(*) from public.workshop_registrations where workshop_id=target and status::text<>'cancelled');
   if n+r.participants>w.capacity then raise exception 'No quedan plazas suficientes. Utiliza la lista de espera.' using errcode='22023'; end if;
  end if;
  update seven_pre.requests set status=s,updated_at=clock_timestamp() where id=r.id;
  insert into seven_admin.audit(actor,action,target,details) values(actor,'prereg_status',r.id,jsonb_build_object('before',r.status,'after',s));
 end if;
 return jsonb_build_object('ok',true);
end; $function$
) then raise exception 'Revisa los nombres y edades.' using errcode='22023'; end if;
  if exists(select 1 from jsonb_array_elements(payload#>'{details,attendees}') a where (a->>'age')::int>120) then raise exception 'Revisa las edades.' using errcode='22023'; end if;
  select count(*) into m from jsonb_array_elements(payload#>'{details,attendees}') a where (a->>'age')::int<18;
  if jsonb_typeof(payload#>'{details,availability}') is distinct from 'array' then raise exception 'Indica tu disponibilidad.' using errcode='22023'; end if;
  if jsonb_array_length(payload#>'{details,availability}')<1 or jsonb_array_length(payload#>'{details,availability}')>5
    or exists(select 1 from jsonb_array_elements_text(payload#>'{details,availability}') a where a not in ('weekday_morning','weekday_afternoon','weekend_morning','weekend_afternoon','flexible')) then
    raise exception 'Revisa la disponibilidad.' using errcode='22023'; end if;
  if m>0 and (payload#>>'{details,guardian}' is distinct from 'true' or coalesce(payload#>>'{details,accompaniment}','') not in ('yes','no','undecided')) then raise exception 'Indica el acompañamiento y confirma que eres madre, padre o tutor legal.' using errcode='22023'; end if;
  if char_length(coalesce(payload#>>'{details,needs}',''))>1500 then raise exception 'Resume las adaptaciones en un máximo de 1500 caracteres.' using errcode='22023'; end if;
  if trim(coalesce(payload#>>'{details,needs}',''))<>'' and payload#>>'{details,needs_consent}' is distinct from 'true' then raise exception 'Autoriza el uso de las necesidades indicadas para preparar el taller.' using errcode='22023'; end if;

  if n is null or m is null or n<1 or n>30 or m<0 or m>n then raise exception 'Revisa el número de participantes.' using errcode='22023'; end if;
  select * into r from seven_pre.requests where workshop_id=target and user_id=actor for update;
  if r.id is not null and r.status<>'cancelled' then return jsonb_build_object('ok',true,'already_exists',true); end if;
  insert into seven_pre.requests(workshop_id,user_id,participants,minors) values(target,actor,n,m)
  on conflict(workshop_id,user_id) do update set participants=excluded.participants,minors=excluded.minors,status='pending',privacy_accepted_at=clock_timestamp(),updated_at=clock_timestamp();
 elsif action='cancel' then
  update seven_pre.requests set status='cancelled',updated_at=clock_timestamp() where workshop_id=target and user_id=actor;
 elsif action='admin_save' then
  select * into r from seven_pre.requests where id=(payload->>'id')::uuid for update;
  if r.updated_at is distinct from (payload->>'expected_updated_at')::timestamptz then raise exception 'La solicitud ha cambiado. Actualiza antes de guardar.' using errcode='40001'; end if;
  s:=payload->>'status';
  if s is null or s not in ('pending','confirmed','waitlist','cancelled') then raise exception 'Estado no válido.' using errcode='22023'; end if;
  if s='confirmed' then
   if w.starts_at is null or w.capacity is null then raise exception 'Confirma primero la fecha y el aforo del taller.' using errcode='22023'; end if;
   select coalesce(sum(participants),0) into n from seven_pre.requests where workshop_id=target and status='confirmed' and id<>r.id;
   n:=n+(select count(*) from public.workshop_registrations where workshop_id=target and status::text<>'cancelled');
   if n+r.participants>w.capacity then raise exception 'No quedan plazas suficientes. Utiliza la lista de espera.' using errcode='22023'; end if;
  end if;
  update seven_pre.requests set status=s,updated_at=clock_timestamp() where id=r.id;
  insert into seven_admin.audit(actor,action,target,details) values(actor,'prereg_status',r.id,jsonb_build_object('before',r.status,'after',s));
 end if;
 return jsonb_build_object('ok',true);
end; $function$



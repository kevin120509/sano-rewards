
const fs=require('fs'),assert=require('assert/strict');
const {PGlite}=require(process.argv[2] || '@electric-sql/pglite');
(async()=>{
const db=new PGlite();try{
await db.exec(`create schema private; create schema auth;
create type public.coupon_kind as enum('drink','bakery','coldfoam');
create type public.coupon_status as enum('available','expired','redeemed','voided');
create type public.card_status as enum('open','reward_ready','redeemed','expired');
create table public.program_settings(id smallint primary key, goal int, stamp_min numeric, bakery_min numeric, coldfoam_min numeric, drink_days int, bakery_days int, coldfoam_days int, journey_days smallint default 15 constraint program_settings_journey_days_check check(journey_days=15));
insert into public.program_settings values(1,7,65,200,250,15,15,15,15);
create table public.customers(id uuid primary key,profile_id uuid,group_id uuid,code_number int);
create table public.loyalty_cards(id uuid primary key default gen_random_uuid(),customer_id uuid,visits_count int default 0,visits_goal int default 7,status public.card_status default 'open',journey_started_at timestamptz,journey_expires_at timestamptz,created_at timestamptz default now(),completed_at timestamptz,expired_at timestamptz,redeemed_at timestamptz,redeemed_receipt_id uuid,constraint journey_15_day_window check ((journey_started_at is null and journey_expires_at is null) or (journey_started_at is not null and journey_expires_at=journey_started_at+interval '360 hours')));
create table public.coupons(id uuid primary key default gen_random_uuid(),customer_id uuid,card_id uuid,kind public.coupon_kind,status public.coupon_status default 'available',issued_at timestamptz default now(),valid_from date,expires_at timestamptz,source_receipt_id uuid,source_visit_id uuid,issued_by uuid,note text,redeemed_at timestamptz,redeemed_date date,redeemed_receipt_id uuid,redeemed_by uuid,unique(card_id,kind));
create table public.visits(id uuid primary key default gen_random_uuid(),customer_id uuid,card_id uuid,visited_at timestamptz default now(),visit_date date default current_date,receipt_id uuid,added_by uuid,voided_at timestamptz);
create table public.profiles(id uuid primary key,full_name text,phone text,email text);
create table public.groups(id uuid primary key,name text,prefix text,primary_color text,accent_color text,welcome_message text,theme text);
create table public.tiers(id uuid primary key,code text,name text);
create table public.promotions(id uuid primary key,title text,subtitle text,image_url text,sort int,created_at timestamptz,active boolean);
create function public.business_tz() returns text language sql immutable as 'select ''America/Merida''::text';
create function private.local_date(p_at timestamptz default now()) returns date language sql stable as 'select (p_at at time zone public.business_tz())::date';
create function private.extra_allowed(uuid,public.coupon_kind) returns boolean language sql as 'select true';
create function private.current_card(p_customer uuid) returns public.loyalty_cards language sql stable as 'select * from public.loyalty_cards where customer_id=p_customer and status in (''open'',''reward_ready'') and (journey_expires_at is null or journey_expires_at>now()) order by created_at desc limit 1';
create function private.start_new_card(p_customer uuid) returns public.loyalty_cards language plpgsql as 'declare v public.loyalty_cards; begin select * into v from public.loyalty_cards where customer_id=p_customer and status=''open''; if found then return v; end if; insert into public.loyalty_cards(customer_id) values(p_customer) returning * into v; return v; end';
create function public.effective_tier_id(uuid) returns uuid language sql as 'select id from public.tiers limit 1';
create function auth.uid() returns uuid language sql as 'select ''11111111-1111-1111-1111-111111111111''::uuid';
insert into public.customers(id,profile_id) values('11111111-1111-1111-1111-111111111111','11111111-1111-1111-1111-111111111111'),('22222222-2222-2222-2222-222222222222',null),('33333333-3333-3333-3333-333333333333',null);
insert into public.loyalty_cards(id,customer_id,visits_count,journey_started_at,journey_expires_at) values('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111',1,now()-interval '48 hours',now()+interval '312 hours'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','22222222-2222-2222-2222-222222222222',1,now()-interval '384 hours',now()-interval '24 hours');
insert into public.coupons(customer_id,card_id,kind,valid_from,expires_at) values('11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bakery',current_date,now()+interval '12 days');
`);
const one=async(sql)=>(await db.query(sql)).rows[0];
const oldExpiry=(await one("select expires_at from public.coupons limit 1")).expires_at.toISOString();
const migration=fs.readFileSync('supabase/changes/journey_30_independent.sql','utf8').replace(/^\\uFEFF/,'');
await db.exec(migration);
let a=await one("select journey_days,drink_days,bakery_days,coldfoam_days from public.program_settings");assert.deepEqual(a,{journey_days:30,drink_days:15,bakery_days:15,coldfoam_days:15});
a=await one("select extract(epoch from journey_expires_at-journey_started_at)/3600 as h from public.loyalty_cards where id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'");assert.equal(Number(a.h),720);
a=await one("select extract(epoch from journey_expires_at-journey_started_at)/3600 as h from public.loyalty_cards where id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'");assert.equal(Number(a.h),360);
assert.equal((await one("select expires_at from public.coupons limit 1")).expires_at.toISOString(),oldExpiry);
await db.exec("create trigger test_visit after insert on public.visits for each row execute function public.visits_after_insert(); insert into public.loyalty_cards(id,customer_id) values('cccccccc-cccc-cccc-cccc-cccccccccccc','33333333-3333-3333-3333-333333333333'); insert into public.visits(customer_id,card_id) values('33333333-3333-3333-3333-333333333333','cccccccc-cccc-cccc-cccc-cccccccccccc');");
a=await one("select visits_count,extract(epoch from journey_expires_at-journey_started_at)/3600 as h from public.loyalty_cards where id='cccccccc-cccc-cccc-cccc-cccccccccccc'");assert.equal(a.visits_count,1);assert.equal(Number(a.h),720);
await db.exec("update public.loyalty_cards set journey_started_at=now()-interval '696 hours',journey_expires_at=now()+interval '24 hours',visits_count=7,status='reward_ready',completed_at=now() where id='cccccccc-cccc-cccc-cccc-cccccccccccc'; select private.issue_coupon('33333333-3333-3333-3333-333333333333','cccccccc-cccc-cccc-cccc-cccccccccccc','drink',private.local_date(),null,null,null,null);");
a=await one("select extract(epoch from expires_at-lc.completed_at)/3600 as hours,expires_at>lc.journey_expires_at as independent from public.coupons join public.loyalty_cards lc on lc.id=card_id where kind='drink'");assert.equal(Number(a.hours),360);assert.equal(a.independent,true);
await db.exec("update public.loyalty_cards set journey_started_at=now()-interval '744 hours',journey_expires_at=now()-interval '24 hours' where id='cccccccc-cccc-cccc-cccc-cccccccccccc'; select private.expire_customer_journey('33333333-3333-3333-3333-333333333333');");
a=await one("select lc.status as card,k.status as coupon from public.loyalty_cards lc join public.coupons k on k.card_id=lc.id where lc.id='cccccccc-cccc-cccc-cccc-cccccccccccc'");assert.deepEqual(a,{card:'expired',coupon:'available'});
a=await one("select private.redeem_coupon(id,null,null,now()+interval '1 day') as result from public.coupons where kind='drink'");assert.equal(a.result,'redeemed');
a=await one("select count(*)::int as n from public.loyalty_cards where customer_id='33333333-3333-3333-3333-333333333333' and status='open'");assert.equal(a.n,0);
console.log('PASS: 30 días, histórica 15, cupón existente intacto, primer sello, beneficio independiente 15, expiración y canje posterior sin duplicar tarjeta.');
}finally{await db.close();}})().catch(e=>{console.error(e.message);process.exitCode=1});


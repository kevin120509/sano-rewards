const fs=require('fs'),assert=require('assert/strict');
const {PGlite}=require(process.argv[2] || '@electric-sql/pglite');
(async()=>{const db=new PGlite();try {
 const source=fs.readFileSync('frontend/scripts/test-journey-30.cjs','utf8');
 const setup=source.split('await db.exec(`')[1].split('`);')[0];
 await db.exec(setup);
 await db.exec(fs.readFileSync('supabase/changes/journey_30_independent.sql','utf8'));
 await db.exec(`create role anon; create role authenticated;
 alter table public.customers add column status text not null default 'active' check(status in ('active','blocked'));
 alter table public.customers add column loyverse_customer_id text;
 alter table public.customers add column created_at timestamptz default now();
 alter table public.groups add column is_default boolean default true;
 alter table public.groups add column active boolean default true;
 alter table public.groups add column registration_token text;
 alter table public.tiers add column is_default boolean default true;
 alter table public.program_settings add column promo_category_ids text[] default '{}';
 alter table public.program_settings add column dining_options_counted text[];
 alter table public.program_settings add column journey_policy_started_at timestamptz default now()-interval '1 year';
 create table public.audit_log(actor_id uuid,action text,entity text,entity_id uuid,after jsonb);
 create table public.loyverse_receipts(id uuid primary key default gen_random_uuid(),receipt_number text,receipt_type text default 'SALE',refund_for text,receipt_at timestamptz default now(),cancelled_at timestamptz,status text default 'pending',status_reason text,processed_at timestamptz,attempts int default 0,customer_id uuid,raw jsonb,paid_amount numeric,regular_amount numeric,dining_option text);
 create table public.receipt_discounts(receipt_id uuid,loyverse_discount_id text,amount numeric);
 create table public.loyverse_items(loyverse_id text,category_id text);
 create table public.loyverse_categories(loyverse_id text,name text);
 create function private.program() returns public.program_settings language sql as 'select * from public.program_settings where id=1';
 create function private.require_role(p_roles text[]) returns void language plpgsql as $$begin if not (coalesce(current_setting('test.role',true),'')=any(p_roles)) then raise exception 'Sin permiso' using errcode='42501';end if;end$$;
 create function private.customer_summary(p_customer uuid) returns jsonb language sql as $$select jsonb_build_object('id',id,'status',status) from public.customers where id=p_customer$$;
 create function public.ensure_open_card(uuid,text) returns public.loyalty_cards language sql as $$select private.start_new_card($1)$$;
 create function public.local_period() returns text language sql as $$select '202612'::text$$;
 create function private.today_local() returns date language sql as $$select private.local_date()$$;
 create function public.generate_code_number() returns smallint language sql as $$select 1234::smallint$$;
 insert into public.profiles(id,full_name,phone,email) values('11111111-1111-1111-1111-111111111111','Usuario prueba','9991234567','prueba@example.invalid');
 insert into public.groups(id,name,prefix,primary_color,accent_color) values('dddddddd-dddd-dddd-dddd-dddddddddddd','Familia Sano Bistro','C','#333','#fff');
 insert into public.tiers(id,code,name) values('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','consentido','Familia');
 update public.customers set group_id='dddddddd-dddd-dddd-dddd-dddddddddddd',code_number=1234,loyverse_customer_id='fixture-only' where id='11111111-1111-1111-1111-111111111111';
 create trigger test_visit after insert on public.visits for each row execute function public.visits_after_insert();
 insert into public.coupons(customer_id,card_id,kind,valid_from,expires_at) values('11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','coldfoam',current_date,now()+interval '5 days');
 `);
 await db.exec(String.raw`CREATE OR REPLACE FUNCTION public.find_customer_in_receipt(p_raw jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  v_lv    text;
  v_text  text;
  v_match text[];
  v_id    uuid;
begin
  v_lv := nullif(p_raw ->> 'customer_id', '');
  if v_lv is not null then
    select id into v_id
      from public.customers
     where loyverse_customer_id = v_lv
       and status = 'active';
    if v_id is not null then return v_id; end if;
  end if;

  select concat_ws(' ', p_raw ->> 'note', string_agg(li ->> 'line_note', ' '))
    into v_text
    from jsonb_array_elements(coalesce(p_raw -> 'line_items', '[]'::jsonb)) li;

  for v_match in
    select regexp_matches(upper(coalesce(v_text, '')), '([A-Z]{1,2})\s*-?\s*([0-9]{4})', 'g')
  loop
    select c.id into v_id
      from public.customers c
      join public.groups g on g.id = c.group_id
     where c.code_number = v_match[2]::smallint
       and g.prefix = v_match[1]
       and c.status = 'active';
    if v_id is not null then return v_id; end if;
  end loop;
  return null;
end $function$;`);
 // The proposed migration replaces exact functions from today's production; we execute those functions in isolation.
 await db.exec(fs.readFileSync('supabase/changes/customer_access_and_milestones.sql','utf8'));
 const one=async(q)=>(await db.query(q)).rows[0];const cid='11111111-1111-1111-1111-111111111111',card='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
 const getCard=async()=>(await one('select public.my_card() as data')).data;
 let view=await getCard();assert.equal(view.status,'active');assert.equal(view.milestone_benefits.bakery,true);assert.equal(view.milestone_benefits.coldfoam,false);
 const before=await one("select count(*)::int n,md5(string_agg(id::text||expires_at::text||status::text,',' order by id)) h from public.coupons");
 await db.exec("select set_config('test.role','manager',false)");
 await assert.rejects(db.query("select public.admin_set_customer_status('"+cid+"','blocked','motivo de prueba')"),/Sin permiso/);
 await db.exec("select set_config('test.role','owner',false)");
 await assert.rejects(db.query("select public.admin_set_customer_status('"+cid+"','blocked','x')"),/motivo/);
 await db.exec("select public.admin_set_customer_status('"+cid+"','blocked','motivo de prueba')");
 view=await getCard();assert.equal(view.status,'blocked');assert.equal(view.code,'');
 assert.equal((await one("select private.redeem_coupon(id,null,null,now()) as result from public.coupons where card_id='"+card+"' and kind='bakery'")).result,'not_available');
 assert.equal((await one("select private.issue_coupon('"+cid+"','"+card+"','bakery',current_date,null,null,null,null) as result")).result,null);
 await assert.rejects(db.query("insert into public.visits(customer_id,card_id) values('"+cid+"','"+card+"')"),/Tarjeta suspendida/);
 assert.equal((await one("select count(*)::int n from public.visits")).n,0);
 assert.equal((await one("select public.find_customer_in_receipt('{\"customer_id\":\"fixture-only\"}'::jsonb) as id")).id,null);
 assert.equal((await one("select public.find_customer_in_receipt('{\"note\":\"C-1234\"}'::jsonb) as id")).id,null);
 await db.exec("insert into public.loyverse_receipts(receipt_number,raw) values('fixture-receipt','{\"customer_id\":\"fixture-only\",\"total_money\":200,\"line_items\":[]}'::jsonb)");
 assert.equal((await one("select public.process_receipt(id) as result from public.loyverse_receipts")).result,'no_customer_code');
 assert.equal((await one("select public.register_customer(null) as id")).id,cid);
 const after=await one("select count(*)::int n,md5(string_agg(id::text||expires_at::text||status::text,',' order by id)) h from public.coupons");assert.deepEqual(before,after);
 await db.exec("select public.admin_set_customer_status('"+cid+"','active','reactivacion de prueba')");
 view=await getCard();assert.equal(view.status,'active');assert.equal(view.code,'C-1234');
 assert.equal((await one("select public.find_customer_in_receipt('{ \"note\":\"C-1234\"}'::jsonb) as id")).id,cid);
 await db.exec("insert into public.visits(customer_id,card_id) values('"+cid+"','"+card+"')");
 assert.equal((await one("select count(*)::int n from public.visits")).n,1);
 assert.equal((await one("select count(*)::int n from public.audit_log")).n,2);
 console.log('PASS: iconos solo del recorrido actual, permisos owner, motivo, auditoria, bloqueo QR/sellos/cupones/Loyverse, reactivacion y conservacion de historial.');
}finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1});

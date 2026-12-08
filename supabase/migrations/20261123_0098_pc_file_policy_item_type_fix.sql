-- Fix ambiguous item_type (PL/pgSQL var vs column) on insured_items reuse path in pc_file_policy.
-- Live function body is compacted by pg_get_functiondef; match that form.

do $patch$
declare
  def text;
  old_frag text := $old$update insured_items set status = 'covered', display_label = coalesce(item_label, display_label), item_type = case when item_type in ('vehicle','building','contents') then item_type else insured_items.item_type end, details = coalesce(details, '{}'::jsonb) || jsonb_build_object('source', 'policy_setup', 'cover_type', cover, 'policy_id', pol.id) where id = existing_item.id returning id into item_id;$old$;
  new_frag text := $new$update insured_items set status = 'covered', display_label = coalesce(item_label, display_label), details = coalesce(details, '{}'::jsonb) || jsonb_build_object('source', 'policy_setup', 'cover_type', cover, 'policy_id', pol.id) where id = existing_item.id returning id into item_id;
    if item_type in ('vehicle', 'building', 'contents') then
      execute format('update public.insured_items set item_type = %L where id = %L', item_type, item_id);
    end if;$new$;
begin
  def := pg_get_functiondef('public.pc_file_policy(uuid,text,timestamptz,text,uuid,text,text,text,text,text,text,numeric,text,text,text,text,text,numeric,uuid)'::regprocedure);
  if position(old_frag in def) = 0 then
    raise notice 'pc_file_policy item_type fragment not found — already patched or changed';
    return;
  end if;
  execute replace(def, old_frag, new_frag);
end $patch$;

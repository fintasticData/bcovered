-- Block real policy, claim and quote references without treating ordinary wording as a number.

create or replace function app.community_privacy_problem(p_text text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := coalesce(p_text, '');
  v_email text;
  v_marker text;
  v_id text;
begin
  if length(trim(v)) = 0 then
    return 'Write the post before publishing.';
  end if;
  if v ~ '\d{13}' then
    return 'Leave ID numbers out of community posts.';
  end if;
  if regexp_replace(v, '[\s-]', '', 'g') ~ '(\+27|0)[6-8][0-9]{8}' then
    return 'Leave phone numbers out of community posts.';
  end if;
  for v_email in
    select m[1] from regexp_matches(v, '([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})', 'g') as m
  loop
    if v_email !~* '@(mail\.)?bcovered\.co\.za$' then
      return 'Leave personal email addresses out of community posts.';
    end if;
  end loop;
  for v_marker, v_id in
    select m[2], m[3]
      from regexp_matches(v, '\m(policy|claim|quote)\s*(no\.?|number|#)?\s*([A-Z0-9-]{5,})\M', 'gi') as m
  loop
    if v_marker is not null or v_id ~ '[0-9]' then
      return 'Leave policy, claim and quote numbers out of community posts.';
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function app.community_privacy_problem(text) from public, anon, authenticated;

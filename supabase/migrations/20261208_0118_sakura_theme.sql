-- Allow B-Covered Sakura theme key on surface prefs
begin;

do $$
begin
  alter table public.surface_workspace_prefs
    drop constraint if exists surface_workspace_prefs_theme_key_check;
  alter table public.surface_workspace_prefs
    add constraint surface_workspace_prefs_theme_key_check
    check (theme_key in (
      'executive', 'graphite', 'forest', 'sandstone', 'midnight', 'monochrome',
      'amazenga_zen', 'forest_gold', 'african_earth', 'ivory', 'clean_light', 'high_contrast',
      'sakura'
    ));
exception when others then
  null;
end $$;

commit;

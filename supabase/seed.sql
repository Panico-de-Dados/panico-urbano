-- OPCIONAL: dados fictícios para projeto de homologação.
-- Modo demo usa src/data/seed.js, sem executar este arquivo.
begin;
do $$
declare demo_owner uuid := null; -- substitua pelo profiles.id de um cidadão fictício.
begin
 if demo_owner is null then raise exception 'Defina demo_owner antes de executar o seed opcional'; end if;
 insert into public.reports(id,owner_id,category,title,description,neighborhood,latitude,longitude,moderation,status,submitted,illustrative)
 values(gen_random_uuid(),demo_owner,'Buraco na via','[DEMONSTRAÇÃO] Buraco no Centro','Relato fictício do TCC, sem comprovação de problema urbano real.','Centro',-23.5007,-47.4581,'Publicada','Em análise',true,true),
 (gen_random_uuid(),demo_owner,'Iluminação pública','[DEMONSTRAÇÃO] Iluminação da praça','Relato fictício do TCC, sem comprovação de problema urbano real.','Santa Rosália',-23.4851,-47.4475,'Publicada','Registrado',true,true);
 insert into public.report_history(report_id,status,actor,actor_id,note)
 select id,status,'Equipe (demonstração)',demo_owner,'Seed fictício de homologação.' from public.reports where owner_id=demo_owner and title like '[DEMONSTRAÇÃO]%' and not exists(select 1 from public.report_history h where h.report_id=reports.id);
end $$;
commit;

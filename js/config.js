/* ==========================================================================
   CONFIGURAZIONE
   Lascia SUPABASE_URL e SUPABASE_ANON_KEY vuoti → l'app parte in MODALITÀ DEMO
   (dati di esempio salvati solo nel browser).
   Compilali (vedi README, passo 2) → l'app usa il database condiviso.

   La "anon key" è pensata per essere pubblica: la sicurezza è garantita dalle
   regole del database (supabase/schema.sql), NON dal tenerla nascosta.
   Non inserire MAI qui la chiave "service_role".
   ========================================================================== */
window.TANAMEN_CONFIG = {
  SUPABASE_URL:'https://ymsuqimnzmqcgpooazcp.supabase.co' ,
  SUPABASE_ANON_KEY:'sb_publishable_zDbBCgRST7b3a5mM91Smbg_wJppW3mq' ,
  TEAM_NAME: 'TANAMEN',
  VAPID_PUBLIC_KEY: "BDs9iK6anvNqGhh6Qz39NIXY-Bi4CyNVfKujV7QfUQVyMD3EvRY9dNQAB8dUNXUDO9j-kqzFgXPx_4mStC_ibCQ"
};

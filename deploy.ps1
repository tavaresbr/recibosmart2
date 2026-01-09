# Deploy ReciboSmart na Vercel (PowerShell)
# -------------------------------------------------
# 1. Instalar a CLI da Vercel (se ainda não estiver instalada)
#    npm i -g vercel
# 2. Fazer login na Vercel (será solicitado o e‑mail)
#    vercel login
# 3. Vincular ou criar o projeto na Vercel
#    vercel
#    - Escolha "Vite" como framework
#    - Confirme o diretório raiz (.)
#    - Nome do projeto: ReciboSmart (ou outro)
# 4. Adicionar variáveis de ambiente (substitua pelos valores do seu .env)
#    vercel env add VITE_SUPABASE_URL production
#    vercel env add VITE_SUPABASE_ANON_KEY production
#    # Repita para outras variáveis, se houver
# 5. Deploy em produção
#    vercel --prod
# -------------------------------------------------
# Observação: após o login, será enviado um link ao seu e‑mail para confirmar.
# Execute cada linha manualmente ou copie‑cole tudo de uma vez.

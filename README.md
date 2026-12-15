# EAJ Remodelações — site e painel

Site estático (HTML, CSS, JavaScript) com painel de administração em `/admin`, funções da Vercel em `api/` e armazenamento no Vercel Blob.

## Estrutura
- `index.html`, `assets/` — o site (casa 3D em `assets/js/house.js`)
- `assets/js/cms.js` — aplica no site o conteúdo publicado no painel
- `admin/` — painel: pedidos de orçamento, textos, imagens, cores e fontes, contactos e Google, casa 3D
- `api/` — `login`, `content`, `upload`, `file`, `leads` (Node, sem framework)
- `images/` — fotografias originais (ver `images/LEIA-ME.txt`); também se podem trocar no painel

## Pôr a funcionar na Vercel
1. Importar este repositório na Vercel (Add New → Project). Não precisa de build.
2. Storage → Create → **Blob** → escolher acesso **Private** → ligar a este projeto.
3. Settings → Environment Variables → `ADMIN_EMAIL` = o email de entrada e `ADMIN_PASSWORD` = a senha do painel (tipo Sensitive).
4. Deployments → Redeploy.
5. Abrir `https://<o-seu-site>/admin` e entrar com a senha.

## Testar no computador
```
npm install
ADMIN_EMAIL=eu@exemplo.pt ADMIN_PASSWORD=teste npm run dev
```
Abre em http://localhost:3000 (dados guardados na pasta `.data/`).

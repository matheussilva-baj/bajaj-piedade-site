# Bajaj Piedade — catálogo com painel administrativo

Projeto inicial em React + Vite + Supabase para o catálogo público e a administração da loja Piedade.

## O que já está incluído
- Catálogo público com busca e filtro por categoria.
- Página de detalhes com galeria de miniaturas.
- Login individual por e-mail e senha.
- Painel protegido para cadastrar, editar, ativar/desativar e excluir produtos.
- Upload de várias fotos por produto.
- Perfis `admin` e `staff` no banco.
- Políticas RLS para proteger os dados.
- Preparação para adicionar outras lojas futuramente.

## Requisitos
- Node.js 20 ou superior.
- Conta Supabase.

## 1. Criar o projeto Supabase
1. Crie um projeto em https://supabase.com.
2. Abra **SQL Editor** e execute todo o conteúdo de `supabase/schema.sql`.
3. Em **Project Settings > API**, copie a Project URL e a chave `anon`/publishable.
4. Crie `.env` na raiz copiando `.env.example` e preencha:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

Nunca coloque a `service_role` key no React ou no arquivo `.env` com prefixo `VITE_`.

## 2. Instalar e executar
```bash
npm install
npm run dev
```
Abra o endereço local informado pelo Vite.

## 3. Criar o primeiro administrador
1. No Supabase, abra **Authentication > Users** e crie/invite o primeiro usuário.
2. O trigger do SQL cria automaticamente o perfil com papel `staff`.
3. Copie o UUID desse usuário.
4. No SQL Editor, execute:
```sql
update public.profiles
set role = 'admin'
where id = 'COLE_AQUI_O_UUID';
```
5. O usuário já poderá entrar em `/login` e acessar `/admin`.

## 4. Adicionar outros usuários
Para o primeiro lançamento, o administrador da conta pode criar os usuários em **Authentication > Users > Add user / Invite user** no Supabase. O trigger cria cada perfil como `staff` automaticamente. O funcionário define a senha pelo convite e entra no site com seu próprio e-mail e senha.

Para promover outro usuário a administrador, execute no SQL Editor:
```sql
update public.profiles set role = 'admin' where id = 'UUID_DO_USUARIO';
```

## Observações importantes
- Não existe cadastro público de usuários no site. Isso é intencional para impedir que visitantes criem contas administrativas.
- Usuários `staff` e `admin` podem editar o catálogo. Somente `admin` pode alterar perfis e permissões no banco.
- A tela de gerenciamento de usuários dentro do próprio painel pode ser adicionada numa próxima etapa usando uma Supabase Edge Function segura. Não se deve usar a chave `service_role` no navegador.
- O botão WhatsApp está provisório e precisa receber o número oficial da unidade Piedade.
- A estrutura de produtos já tem `store_slug` para permitir expansão futura, mas a primeira versão está limitada a `piedade`.

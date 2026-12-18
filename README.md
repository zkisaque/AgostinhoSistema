# Agostinho Sistema

Painel interno de gestão da **Agostinho Transportes**.

## Estrutura

- `index.html` — telas e estrutura da aplicação.
- `css/style.css` — identidade visual e layout responsivo.
- `js/app.js` — login, navegação e cadastro de clientes.
- `js/config.js` — URL do projeto Supabase e chave pública (publishable).
- `assets/` — recursos visuais.

## Estado atual

- Tela de login com usuário e senha.
- Autenticação pelo Supabase.
- Verificação de autorização em `public.company_members` antes de abrir o painel.
- Cadastro, consulta, edição e exclusão de clientes.
- As áreas de orçamentos, calculadora, cubagem/carga e configurações ainda precisam ser implementadas.

## Preparar o primeiro acesso

O login do site **não cria contas**. A conta precisa ser criada por um responsável autorizado no Supabase e depois liberada na tabela `company_members`.

1. No Supabase, abra **Authentication → Users** e crie o usuário.
2. O campo Usuário do site usa atualmente esta convenção: se o usuário for `nilson`, o identificador de autenticação correspondente será `nilson@agostinho.local`. A senha é definida diretamente no Supabase; não a coloque no GitHub nem a envie pelo chat.
3. Como esse endereço é um identificador interno e não recebe e-mails, a conta precisa ser criada/confirmada pelo painel administrativo. Se o Supabase rejeitar o domínio `.local`, pare e escolha um endereço válido sob domínio controlado pela empresa antes de continuar.
4. Copie o UUID do usuário criado.
5. No SQL Editor do Supabase, execute o comando abaixo substituindo os valores de exemplo:

```sql
insert into public.company_members (user_id, full_name, role, is_active)
values ('UUID_DO_USUARIO', 'Nome da pessoa', 'owner', true);
```

Use `owner` para o responsável principal, `admin` para gestor e `operator` para operador. Só autorize pessoas que realmente devam acessar os dados da empresa.

## Segurança

- A chave publishable no `js/config.js` é própria para uso no navegador; nunca coloque uma chave `service_role` ou secret key no repositório.
- As tabelas de negócio usam Row Level Security (RLS). A conta só deve acessar dados depois de ser adicionada como membro ativo.
- Não cadastre dados reais de clientes até que o responsável confira o controle de acesso e os testes de autorização.
- Não publique senhas, documentos, endereços ou dados pessoais neste repositório.

## Publicação

O projeto pode ser publicado pelo GitHub Pages em **Settings → Pages**, selecionando a branch `main` e a pasta `/ (root)`.

---

Agostinho Transportes · Sistema interno

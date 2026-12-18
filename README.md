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

## Primeiro acesso

A tela de login inclui **Primeiro acesso? Criar minha conta**. Use essa opção uma única vez para criar o primeiro administrador. O cadastro cria a conta no Supabase Auth e libera o primeiro membro como `owner`. Depois que a primeira conta existir, o cadastro inicial é bloqueado automaticamente; novos usuários precisam ser autorizados pelo administrador.

O nome de usuário é convertido internamente para `usuario@agostinho.local`. Esse endereço é apenas um identificador de login e não recebe e-mails. A senha é escolhida diretamente na tela de configuração inicial.

## Segurança

- A chave publishable no `js/config.js` é própria para uso no navegador; nunca coloque uma chave `service_role` ou secret key no repositório.
- As tabelas de negócio usam Row Level Security (RLS). A conta só deve acessar dados depois de ser adicionada como membro ativo.
- Não cadastre dados reais de clientes até que o responsável confira o controle de acesso e os testes de autorização.
- Não publique senhas, documentos, endereços ou dados pessoais neste repositório.

## Publicação

O projeto pode ser publicado pelo GitHub Pages em **Settings → Pages**, selecionando a branch `main` e a pasta `/ (root)`.

---

Agostinho Transportes · Sistema interno

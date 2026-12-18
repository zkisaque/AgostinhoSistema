# Agostinho Sistema

Interface inicial do painel interno da **Agostinho Transportes**.

## Estrutura atual

- `index.html` — estrutura das telas.
- `css/style.css` — identidade visual e layout responsivo.
- `js/app.js` — navegação entre as seções e comportamento do menu mobile.
- `js/config.js` — configurações públicas e não sensíveis da aplicação.
- `assets/` — reservado para imagens e outros recursos visuais.

## Estado do projeto

Versão inicial (0.1.0). O painel e a navegação estão montados. As áreas de clientes, orçamentos, calculadora, cubagem/carga e configurações são, por enquanto, telas de apresentação; ainda não armazenam nem processam dados.

## Como visualizar localmente

Abra o arquivo `index.html` em um navegador. Para desenvolvimento, também é possível usar a extensão Live Server do Visual Studio Code.

## Publicação

O projeto pode ser publicado gratuitamente pelo GitHub Pages. A publicação deve ser configurada nas opções **Settings → Pages** do repositório, selecionando a branch `main` e a pasta `/ (root)`, depois que a estrutura inicial estiver pronta.

## Segurança e próximos passos

- Não salve dados pessoais de clientes, documentos, endereços, senhas ou chaves de API neste repositório.
- O GitHub Pages publica arquivos estáticos; ele não fornece banco de dados nem backend.
- Antes de cadastrar clientes reais, será necessário definir armazenamento e controle de acesso apropriados.
- Próximas etapas: construir o cadastro de clientes, o fluxo de orçamentos, os parâmetros de cálculo e o planejamento de carga, validando cada módulo com a empresa.

---
Agostinho Transportes · Sistema interno
# Agostinho Sistema

Painel interno de gestão da **Agostinho Transportes**.

## Módulos disponíveis

- **Visão geral:** indicadores de clientes, orçamentos, mudanças e propostas aprovadas; atividade recente.
- **Clientes:** cadastro, consulta, busca, edição e exclusão.
- **Orçamentos:** editor integrado em formato de planilha simplificada, com catálogo inicial de itens por categoria, quantidade e cubagem automática; cálculo de combustível, mão de obra, alimentação, pedágios, materiais, outros custos e margem; resumo do valor final, distância e impressão/PDF pelo navegador.
- **Calculadora:** composição editável de transporte, embalagem, adicionais e desconto.
- **Cubagem e carga:** consolidação do volume estimado por orçamento e comparação com a capacidade informada do veículo.
- **Mudanças:** agenda por orçamento, data/hora, identificação do veículo, equipe e observações; atualização do status.
- **Configurações:** preferências da empresa salvas localmente no navegador.

## Estrutura

- `index.html` — estrutura das telas.
- `css/style.css` — identidade visual e layout responsivo.
- `js/app.js` — autenticação, navegação e módulos operacionais.
- `js/config.js` — URL do Supabase e chave publishable.
- `assets/` — recursos visuais.

## Banco e segurança

O sistema usa Supabase Auth e as tabelas `company_members`, `clients`, `quotes`, `quote_items`, `moves` e `activity_history`. As tabelas de negócio têm RLS para limitar o acesso a membros ativos da empresa.

- A chave publishable pode ficar no navegador; nunca coloque secret key ou service_role no repositório.
- Senhas não são armazenadas em arquivos do GitHub.
- Não cadastre dados reais até que o responsável da empresa valide o acesso, as permissões e os fluxos.
- As configurações desta versão ficam no armazenamento local do navegador; ainda não sincronizam entre dispositivos.
- A impressão do orçamento usa um modelo inicial genérico. Para ficar idêntica ao documento comercial da empresa, é necessário adaptar ao modelo original aprovado.
- A distância é conferida no Google Maps e informada manualmente; o consumo de combustível é estimado com km, eficiência e preço por litro configuráveis. Não há cálculo automático de rota nesta versão.
- Os valores iniciais de referência da planilha (combustível, diárias, refeições e hora extra) são editáveis. A equipe e os custos devem ser confirmados pelo responsável antes de fechar uma proposta.

## Primeiro acesso

A conta inicial é criada pela configuração de primeiro acesso e passa a ser bloqueada automaticamente quando já existe um usuário Auth. Novos usuários precisam ser provisionados pelo administrador com um fluxo administrativo seguro.

O nome de usuário é convertido para `usuario@agostinho.local`, identificador interno que não recebe e-mails.

## Publicação

O projeto pode ser publicado pelo GitHub Pages em **Settings → Pages**, selecionando a branch `main` e a pasta `/ (root)`.

---

Agostinho Transportes · Sistema interno

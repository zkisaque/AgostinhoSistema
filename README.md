# Agostinho Sistema

Painel interno de gestão da **Agostinho Transportes**.

## Módulos disponíveis

- **Visão geral:** indicadores de clientes, orçamentos, mudanças e propostas aprovadas; atividade recente.
- **Clientes:** cadastro, consulta, busca, edição e exclusão.
- **Orçamentos:** editor integrado com catálogo de itens e cubagem; cálculo de combustível, mão de obra, alimentação, pedágios, frete, materiais, outros custos e lucro; tabela de formas de pagamento (à vista, débito, crédito e parcelamentos), com percentuais editáveis; PDFs para cliente e operação.
- **Calculadora:** composição editável de transporte, embalagem, adicionais e desconto.
- **Cubagem e carga:** seleção de Bongo (11 m³), médio porte (25 m³), semitoco (35 m³), toco (40 m³) ou capacidade personalizada; referências históricas de ajudantes e embalagem para consulta.
- **Mudanças:** agenda por orçamento, data/hora, identificação do veículo, equipe e observações; atualização do status.
- **Configurações:** preferências da empresa salvas localmente no navegador.

## Estrutura

- `index.html` — estrutura das telas.
- `css/style.css` — identidade visual e layout responsivo.
- `js/app.js` — autenticação, navegação e módulos operacionais.
- `js/config.js` — URL do Supabase e chave publishable.
- `assets/` — recursos visuais.

## Referências comerciais e operacionais\n\n- Os percentuais iniciais de pagamento vieram das fórmulas da planilha `MUDANÇA 2026`: à vista 1,995%; débito 2%; crédito à vista 5%; taxa geral de cartão 14%; 3x e 6x sem juros 14,26%; adicional de 4,5% para 6x e 10% para 12x. São editáveis e devem ser confirmados com a operadora antes de uso comercial.\n- Materiais adicionais incluem lonas, colchonetes, enchimento, sacos para colchão, cantoneiras, papelão para móveis, caixas plásticas, sacos, lacres, etiquetas, ferramentas, estiletes, caixas para TV, cabideiros, carrinhos e capas. Quantidades e preços são informados pelo usuário.\n- Mantas são somente Sim/Não, sem quantidade ou preço. Stretch permite unidade ou kg; papel-manilha é calculado somente por kg.\n- As referências de ajudantes e caminhões são históricas e não determinam automaticamente equipe ou capacidade real.\n\n## Banco e segurança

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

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

## Referências comerciais e operacionais\n\n- Os percentuais iniciais de pagamento vieram das fórmulas da planilha `MUDANÇA 2026`: à vista 1,995%; débito 2%; crédito à vista 5%; taxa geral de cartão 14%; 3x e 6x sem juros 14,26%; adicional de 4,5% para 6x e 10% para 12x. São editáveis e devem ser confirmados com a operadora antes de uso comercial.\n- Materiais adicionais incluem lonas, colchonetes, enchimento, sacos para colchão, cantoneiras, papelão para móveis, caixas plásticas, sacos, lacres, etiquetas, ferramentas, estiletes, caixas para TV, cabideiros, carrinhos e capas. Quantidades e preços são informados pelo usuário.\n- Mantas exibem a quantidade calculada pela fórmula M10, permitem ajuste manual e continuam com custo zero conforme a planilha. Stretch permite unidade ou kg; papel-manilha é calculado somente por kg.\n- As referências de ajudantes e caminhões são históricas e não determinam automaticamente equipe ou capacidade real.\n\n## Banco e segurança

O sistema usa Supabase Auth e as tabelas `company_members`, `clients`, `quotes`, `quote_items`, `moves` e `activity_history`. As tabelas de negócio têm RLS para limitar o acesso a membros ativos da empresa.

- A chave publishable pode ficar no navegador; nunca coloque secret key ou service_role no repositório.
- Senhas não são armazenadas em arquivos do GitHub.
- Não cadastre dados reais até que o responsável da empresa valide o acesso, as permissões e os fluxos.
- As configurações desta versão ficam no armazenamento local do navegador; ainda não sincronizam entre dispositivos.
- A impressão do orçamento usa um modelo inicial genérico. Para ficar idêntica ao documento comercial da empresa, é necessário adaptar ao modelo original aprovado.
- A rota pode ser calculada em três trechos (base → origem → destino → base) pela Google Routes API, por meio da Edge Function `calculate-route`. Configure `GOOGLE_MAPS_API_KEY` nos Secrets das Edge Functions do Supabase e habilite a Routes API no Google Cloud. A chave não deve ser colocada no GitHub ou no navegador. Enquanto a chave não estiver configurada, a distância pode ser informada manualmente.
- CEP opcional via ViaCEP; rua, número, complemento, bairro, cidade e UF também podem ser digitados manualmente. O endereço fixo da base fica no código e não é exibido como campo editável.
- O carro de apoio usa a distância total da rota, com combustível, consumo e preço por litro editáveis. Gasolina inicia em R$ 4,10/L e consumo em 8 km/L.
- A cobrança de ajudantes e organizers usa a parte inteira da quantidade calculada (floor), sem arredondar para cima. A quantidade decimal continua visível.
- Mantas exibem apenas quantidade, preenchida pela fórmula da planilha e editável; o custo segue zerado conforme a planilha.
- Os valores iniciais de referência da planilha (combustível, diárias, refeições e hora extra) são editáveis. A equipe e os custos devem ser confirmados pelo responsável antes de fechar uma proposta.

## Primeiro acesso

A conta inicial é criada pela configuração de primeiro acesso e passa a ser bloqueada automaticamente quando já existe um usuário Auth. Novos usuários precisam ser provisionados pelo administrador com um fluxo administrativo seguro.

O nome de usuário é convertido para `usuario@agostinho.local`, identificador interno que não recebe e-mails.

## Publicação

O projeto pode ser publicado pelo GitHub Pages em **Settings → Pages**, selecionando a branch `main` e a pasta `/ (root)`.

---

Agostinho Transportes · Sistema interno

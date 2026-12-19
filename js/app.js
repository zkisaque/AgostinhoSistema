(() => {
  const config = window.AGOSTINHO_CONFIG || {};
  const authScreen = document.getElementById("authScreen");
  const appShell = document.getElementById("appShell");
  const loginForm = document.getElementById("loginForm");
  const loginButton = document.getElementById("loginButton");
  const loginMessage = document.getElementById("loginMessage");
  const logoutButton = document.getElementById("logoutButton");
  const setupForm = document.getElementById("setupForm");
  const setupButton = document.getElementById("setupButton");
  const setupMessage = document.getElementById("setupMessage");
  document.getElementById("showSetupButton").addEventListener("click", () => {
    loginForm.hidden = true;
    document.getElementById("showSetupButton").hidden = true;
    setupForm.hidden = false;
    message(setupMessage, "");
  });
  document.getElementById("backToLoginButton").addEventListener("click", () => {
    setupForm.hidden = true;
    loginForm.hidden = false;
    document.getElementById("showSetupButton").hidden = false;
  });
  setupForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!client) return message(setupMessage, "Conexão indisponível. Atualize a página.", "error");
    const fullName = document.getElementById("setupFullName").value.trim();
    const username = document.getElementById("setupUsername").value.trim().toLowerCase();
    const password = document.getElementById("setupPassword").value;
    const confirmation = document.getElementById("setupPasswordConfirm").value;
    const setupCode = document.getElementById("setupCode").value.trim();
    if (password !== confirmation) return message(setupMessage, "As senhas não coincidem.", "error");
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) return message(setupMessage, "Use de 3 a 40 caracteres no usuário (letras, números, ponto, hífen ou sublinhado).", "error");
    if (password.length < 10) return message(setupMessage, "A senha precisa ter pelo menos 10 caracteres.", "error");
    setupButton.disabled = true;
    setupButton.textContent = "Criando conta...";
    message(setupMessage, "Configurando seu acesso de administrador...");
    try {
      const response = await fetch(config.supabaseUrl + "/functions/v1/bootstrap-owner", {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": config.supabasePublishableKey },
        body: JSON.stringify({ username, password, fullName, setupCode })
      });
      const result = await response.json();
      if (!response.ok) {
        message(setupMessage, result.error || "Não foi possível criar a conta.", "error");
        return;
      }
      const { data, error } = await client.auth.signInWithPassword({ email: username + "@agostinho.local", password });
      if (error || !data.user) {
        message(setupMessage, "Conta criada. Volte ao login e entre com seu usuário e senha.", "success");
        setupForm.hidden = true;
        loginForm.hidden = false;
        document.getElementById("showSetupButton").hidden = true;
        document.getElementById("loginUsername").value = username;
        return;
      }
      const allowed = await verifyMembership(data.user);
      if (allowed) {
        setupForm.reset();
        message(setupMessage, "Conta criada e acesso liberado.", "success");
      }
    } catch (_) {
      message(setupMessage, "Falha de conexão ao criar a conta. Tente novamente.", "error");
    } finally {
      setupButton.disabled = false;
      setupButton.innerHTML = 'Criar conta e entrar <span>→</span>';
    }
  });
  const supabaseLib = window.supabase;
  const client = config.supabaseUrl && config.supabasePublishableKey && supabaseLib
    ? supabaseLib.createClient(config.supabaseUrl, config.supabasePublishableKey)
    : null;

  const pages = [...document.querySelectorAll(".page")];
  const navLinks = [...document.querySelectorAll(".nav-link[data-page]")];
  const sidebar = document.getElementById("sidebar");
  const mobileMenu = document.getElementById("mobileMenu");
  const breadcrumb = document.getElementById("breadcrumbCurrent");
  const titles = { inicio:"Visão geral", clientes:"Clientes", orcamentos:"Orçamentos", calculadora:"Calculadora", carga:"Cubagem e carga", configuracoes:"Configurações" };
  let currentUser = null;
  let clients = [];

  function message(element, text, kind = "") {
    if (!element) return;
    element.textContent = text;
    element.className = "form-message" + (kind ? " " + kind : "");
  }
  function showPage(name) {
    const target = document.getElementById("page-" + name);
    if (!target) return;
    pages.forEach(page => page.classList.toggle("active", page === target));
    navLinks.forEach(link => link.classList.toggle("active", link.dataset.page === name));
    breadcrumb.textContent = titles[name] || "Visão geral";
    sidebar.classList.remove("open");
    mobileMenu.setAttribute("aria-expanded", "false");
    if (name === "clientes") loadClients();
    if (name === "inicio") loadDashboard();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  navLinks.forEach(link => link.addEventListener("click", () => showPage(link.dataset.page)));
  document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => showPage(button.dataset.go)));
  mobileMenu.addEventListener("click", () => {
    const isOpen = sidebar.classList.toggle("open");
    mobileMenu.setAttribute("aria-expanded", String(isOpen));
  });
  document.addEventListener("focusin",event=>{const input=event.target;if(input instanceof HTMLInputElement&&input.type==="number"&&input.value==="0")input.value="";});
  document.addEventListener("focusout",event=>{const input=event.target;if(input instanceof HTMLInputElement&&input.type==="number"&&input.value==="")input.value="0";});
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      sidebar.classList.remove("open");
      mobileMenu.setAttribute("aria-expanded", "false");
    }
  });

  function setSignedIn(user) {
    currentUser = user;
    authScreen.hidden = !!user;
    appShell.hidden = !user;
    // O nome e o perfil são definidos por verifyMembership usando company_members.
    // Não sobrescrever aqui o nome completo nem a função já carregados do banco.
  }

  async function verifyMembership(user) {
    const { data, error } = await client.from("company_members")
      .select("user_id, full_name, role, is_active")
      .eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!data || !data.is_active) {
      await client.auth.signOut();
      setSignedIn(null);
      message(loginMessage, "Sua conta ainda não foi autorizada pela administração da empresa.", "error");
      return false;
    }
    const display = data.full_name || (user.email || "Usuário").split("@")[0];
    document.getElementById("userDisplay").textContent = display;
    document.getElementById("userRole").textContent = data.role === "owner" ? "Administrador" : data.role === "admin" ? "Gestor" : "Operador";
    document.getElementById("topAvatar").textContent = display.trim().slice(0, 2).toUpperCase();
    setSignedIn(user);
    loadDashboard();
    return true;
  }

  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!client) return message(loginMessage, "Não foi possível iniciar a conexão. Confira a configuração.", "error");
    loginButton.disabled = true;
    loginButton.textContent = "Entrando...";
    message(loginMessage, "Verificando acesso...");
    const username = document.getElementById("loginUsername").value.trim().toLowerCase();
    const password = document.getElementById("loginPassword").value;
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
      message(loginMessage, "Use um usuário de 3 a 40 caracteres: letras, números, ponto, hífen ou sublinhado.", "error");
      loginButton.disabled = false;
      loginButton.innerHTML = 'Entrar no sistema <span>→</span>';
      return;
    }
    try {
      // Convenção atual: o usuário "nome" corresponde ao e-mail interno "nome@agostinho.local".
      const email = username + "@agostinho.local";
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        message(loginMessage, "Não foi possível entrar. Confira usuário e senha.", "error");
        return;
      }
      const allowed = await verifyMembership(data.user);
      if (allowed) message(loginMessage, "");
    } catch (_) {
      await client.auth.signOut();
      setSignedIn(null);
      message(loginMessage, "Falha ao validar o acesso. Confira sua conexão e tente novamente.", "error");
    } finally {
      loginButton.disabled = false;
      loginButton.innerHTML = 'Entrar no sistema <span>→</span>';
    }
  });

  logoutButton.addEventListener("click", async () => {
    await client.auth.signOut();
    clients = [];
    setSignedIn(null);
    message(loginMessage, "Você saiu do sistema.");
  });

  const clientFormCard = document.getElementById("clientFormCard");
  const clientForm = document.getElementById("clientForm");
  const clientsBody = document.getElementById("clientsTableBody");
  const clientsMessage = document.getElementById("clientsMessage");
  const clientFormMessage = document.getElementById("clientFormMessage");
  const clientSearch = document.getElementById("clientSearch");

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  }
  function renderClients() {
    const term = clientSearch.value.trim().toLocaleLowerCase("pt-BR");
    const filtered = clients.filter(item => [item.name,item.phone,item.document_number,item.email].some(value => String(value || "").toLocaleLowerCase("pt-BR").includes(term)));
    document.getElementById("clientCount").textContent = clients.length + (clients.length === 1 ? " cliente cadastrado" : " clientes cadastrados");
    if (!filtered.length) {
      clientsBody.innerHTML = '<tr><td colspan="5" class="empty-cell">' + (clients.length ? "Nenhum cliente corresponde à busca." : "Nenhum cliente cadastrado ainda.") + '</td></tr>';
      return;
    }
    clientsBody.innerHTML = filtered.map(item => '<tr><td><strong>' + escapeHtml(item.name) + '</strong></td><td>' + escapeHtml(item.phone || "—") + '</td><td>' + escapeHtml(item.document_number || "—") + '</td><td>' + escapeHtml(item.email || "—") + '</td><td class="row-actions"><button type="button" class="table-action" data-edit="' + item.id + '">Editar</button><button type="button" class="table-action danger" data-delete="' + item.id + '">Excluir</button></td></tr>').join("");
  }
  async function loadClients() {
    if (!client || !currentUser) return;
    message(clientsMessage, "Atualizando cadastro...");
    const { data, error } = await client.from("clients").select("id,name,document_number,phone,email,notes,created_at").order("name");
    if (error) {
      clientsBody.innerHTML = '<tr><td colspan="5" class="empty-cell">Não foi possível carregar os clientes.</td></tr>';
      message(clientsMessage, "Erro ao consultar o cadastro. Confira a autorização da conta.", "error");
      return;
    }
    clients = data || [];
    message(clientsMessage, "");
    renderClients();
  }
  function openClientForm(item = null) {
    clientForm.reset();
    document.getElementById("clientId").value = item?.id || "";
    document.getElementById("clientName").value = item?.name || "";
    document.getElementById("clientDocument").value = item?.document_number || "";
    document.getElementById("clientPhone").value = item?.phone || "";
    document.getElementById("clientEmail").value = item?.email || "";
    document.getElementById("clientNotes").value = item?.notes || "";
    document.getElementById("clientFormTitle").textContent = item ? "Editar cliente" : "Novo cliente";
    document.getElementById("saveClientButton").textContent = item ? "Salvar alterações" : "Salvar cliente";
    message(clientFormMessage, "");
    clientFormCard.hidden = false;
    clientFormCard.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  document.getElementById("newClientButton").addEventListener("click", () => openClientForm());
  document.getElementById("cancelClientButton").addEventListener("click", () => { clientFormCard.hidden = true; });
  clientSearch.addEventListener("input", renderClients);
  clientsBody.addEventListener("click", async event => {
    const editId = event.target.dataset.edit;
    const deleteId = event.target.dataset.delete;
    if (editId) {
      const item = clients.find(row => row.id === editId);
      if (item) openClientForm(item);
    }
    if (deleteId) {
      const item = clients.find(row => row.id === deleteId);
      if (!item || !window.confirm('Excluir o cadastro de "' + item.name + '"? O histórico de atividades desse cliente também será removido.')) return;
      const { error } = await client.from("clients").delete().eq("id", deleteId);
      if (error) {
        console.error("Erro ao excluir cliente:", error);
        if (error.code === "23503") {
          return message(clientsMessage, "Este cliente possui orçamento(s) vinculado(s). Para preservar os dados, remova ou transfira os orçamentos antes de excluir o cadastro.", "error");
        }
        return message(clientsMessage, "Não foi possível excluir o cliente. " + (error.message || "Tente novamente."), "error");
      }
      message(clientsMessage, "Cliente excluído.", "success");
      await loadClients();
    }
  });
  clientForm.addEventListener("submit", async event => {
    event.preventDefault();
    const saveButton = document.getElementById("saveClientButton");
    saveButton.disabled = true;
    const id = document.getElementById("clientId").value;
    const payload = {
      name: document.getElementById("clientName").value.trim(),
      document_number: document.getElementById("clientDocument").value.trim() || null,
      phone: document.getElementById("clientPhone").value.trim() || null,
      email: document.getElementById("clientEmail").value.trim() || null,
      notes: document.getElementById("clientNotes").value.trim() || null,
      updated_at: new Date().toISOString()
    };
    const request = id
      ? client.from("clients").update(payload).eq("id", id)
      : client.from("clients").insert(payload);
    const { error } = await request;
    saveButton.disabled = false;
    if (error) return message(clientFormMessage, "Não foi possível salvar o cliente. Tente novamente.", "error");
    await logActivity(id ? "Cliente atualizado" : "Cliente cadastrado",{}, {client_id:id||undefined});
    clientFormCard.hidden = true;
    message(clientsMessage, id ? "Cadastro atualizado." : "Cliente cadastrado.", "success");
    await loadClients();
  });


  // Módulo de orçamentos, cubagem e operações
  let quoteItemsDraft = [];
  let tripNumbers = [1];
  let activeTripNumber = 1;
  let operationDays = [{activity:"Viagem/transporte",activity_detail:"",date:"",time:"",notes:""}];
  let quotesCache = [];
  let movesCache = [];
  const money = value => new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value)||0);
  const number = value => Number(value)||0;
  const dateBR = value => { if (!value) return "—"; const raw=String(value).trim(); const parsed=/^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(raw+"T12:00:00") : new Date(raw); return Number.isNaN(parsed.getTime()) ? "—" : new Intl.DateTimeFormat("pt-BR").format(parsed); };
  async function logActivity(action, details = {}, ids = {}) {
    try { await client.from("activity_history").insert({ action, details, client_id:ids.client_id||null, quote_id:ids.quote_id||null, move_id:ids.move_id||null, created_by:currentUser?.id||null }); } catch (_) {}
  }
  function quoteStatusLabel(status) { return ({draft:"Rascunho",sent:"Enviado",approved:"Aprovado",rejected:"Recusado",expired:"Expirado",cancelled:"Cancelado"})[status]||status; }
  function refreshQuoteClientOptions() {
    const select=document.getElementById("quoteClient");
    const moveSelect=document.getElementById("moveQuote");
    const opts=clients.map(c=>'<option value="'+c.id+'">'+escapeHtml(c.name)+'</option>').join("");
    select.innerHTML='<option value="">Selecione um cliente</option>'+opts;
    moveSelect.innerHTML='<option value="">Selecione um orçamento</option>'+quotesCache.filter(q=>q.status==="approved"||q.status==="sent").map(q=>'<option value="'+q.id+'">#'+q.quote_number+' — '+escapeHtml(q.clients?.name||"Cliente")+'</option>').join("");
  }
  // Catálogo fiel à Plan1!A3:D144. A terceira posição guarda a linha original.
  const workbookCatalogData = `3|Sala|abajour|0.1
4|Cozinha|ADEGA 12 GARRAFAS|0.1
5|Cozinha|ADEGA 30 GARRAFAS|0.3
6|Sala|APARADOR|0.8
7|Sala|aparelho de som|0.3
8|Eletrodomésticos|AR COND.PORTATIL|0.2
9|Cozinha|ARM.COZINHA 4 MOD.|2
10|Cozinha|ARMÁRIO DE AÇO|0.6
11|Cozinha|armario de coz.vertical|0.8
12|Cozinha|armario sup geladeira|0.2
13|Cozinha|armario superior|0.4
14|Escritório|arquivo de metal|0.55
15|Cozinha|balcão 2 portas|0.8
16|Cozinha|balcão 3 portas|1
17|Cozinha|balcão 4 portas|1.2
18|Área externa/Jardim|BANCO DE JARDIM|0.4
19|Cozinha|BANQUETA|0.08
20|Sala|BANQUINHO|0.1
21|Sala|bar|0.8
22|Sala|BASE DA MESA|0.3
23|Utilidades|BAÚ|0.2
24|Eletrodomésticos|BEBEDOURO CHÃO|0.4
25|Quarto|BELICHE COMUM|1
26|Quarto|berco desmontado|0.23
27|Quarto|BICAMA|1.2
28|Esporte/Lazer|BICICLETA|0.5
29|Esporte/Lazer|BICICLETA ERGOM.|0.8
30|Sala|biombo|0.3
31|Cozinha|BOTIJÃO GÁS|0.2
32|Sala|buffet|0.8
33|Quarto|CABECEIRA|0.5
34|Quarto|cabideiro|0.76
35|Quarto|CABIDEIRO|0.2
36|Sala|cadeira (2unid)|0.45
37|Sala|cadeira balanço|0.3
38|Sala|cadeira de braço|0.3
39|Escritório|CADEIRA GIR.EXECUT.|0.55
40|Escritório|cadeira giratoria|0.42
41|Quarto|cadeirão criança|0.3
42|Cozinha|CAFETEIRA|0.01
43|Utilidades|CAIXA DE PAPELAO|0.08
44|Utilidades|CAIXA GRANDE|0.15
45|Quarto|cama box comum|1.15
46|Quarto|cama box king|1.55
47|Quarto|cama box queen|1.4
48|Quarto|cama box solteiro|0.68
49|Quarto|cama infantil (desm.)|0.5
50|Infantil|CARRINHO DE BEBE|0.5
51|Cozinha|carrinho de cha|0.4
52|Banheiro/Lavanderia|CESTO DE ROUPAS|0.2
53|Área externa/Jardim|CHURRASQUEIRA|0.8
54|Utilidades|COFRE GRANDE|1.5
55|Utilidades|COFRE MEDIO|1
56|Utilidades|COFRE PEQ.|0.5
57|Quarto|colchao casal comum|0.86
58|Quarto|colchao casal king|1.15
59|Quarto|colchao casal queen|1.03
60|Quarto|colchao solteiro|0.51
61|Quarto|comoda infantil|0.85
62|Quarto|comoda simples|0.42
63|Quarto|criado mudo|0.2
64|Sala|cristaleira|1
65|Utilidades|ESCADA GRANDE|0.1
66|Escritório|escrivaninha|0.55
67|Escritório|ESCRIVANINHA EM L|1.2
68|Sala|ESPELHO GRANDE|0.4
69|Sala|ESPELHO PEQ.|0.1
70|Sala|estante|1.12
71|Sala|estante alta|1.5
72|Sala|estante baixa|1
73|Sala|ESTANTE PEQ.|0.5
74|Esporte/Lazer|ESTEIRA DE GIN.|0.6
75|Esporte/Lazer|esteira de ginastica|1
76|Eletrodomésticos|EXAUSTOR (SUGGAR)|0.2
77|Cozinha|FILTRO DE PIA|0.1
78|Eletrodomésticos|fogao|0.4
79|Eletrodomésticos|FOGÃO COOKTOP|0.08
80|Eletrodomésticos|forno eletrico|0.1
81|Eletrodomésticos|FREEZER HORIZ.|1
82|Eletrodomésticos|FREEZER VERTICAL|0.8
83|Eletrodomésticos|frigobar|0.4
84|Cozinha|gabinete de cozinha|0.36
85|Eletrodomésticos|geladeira|0.882
86|Eletrodomésticos|GELADEIRA SIDE BY SIDE|1.2
87|Quarto|guarda roupa casal desmont.|1.87
88|Quarto|GUARDA ROUPA GG|2.3
89|Quarto|guarda roupa infantil|0.8
90|Sala|HOME THEATER|0.3
91|Eletrodomésticos|lava loucas|0.18
92|Sala|LUMINÁRIA|0.2
93|Sala|lustre pequeno/luminaria|0.1
94|Utilidades|MALA|0.2
95|Área externa/Jardim|MAQ. DE C. GRAMA|0.5
96|Eletrodomésticos|maq.lavar|0.682
97|Escritório|MAQUINA DE COSTURA|0.5
98|Quarto|MESA CABECEIRA|0.3
99|Escritório|MESA COMPUTADOR|0.6
100|Sala|MESA DE CENTRO|0.2
101|Cozinha|mesa de jantar grande|0.8
102|Cozinha|mesa de jantar pequena|0.5
103|Área externa/Jardim|MESA E CAD.VARANDA|2
104|Sala|mesa lateral|0.4
105|Sala|mesa telefone|0.2
106|Sala|mesa tv|0.4
107|Eletrodomésticos|microondas|0.06
108|Sala|NICHO DE PAREDE|0.05
109|Sala|oratório|2
110|Música|ORGÃO ELETRICO|0.5
111|Sala|painel de sala|0.15
112|Quarto|PENTEDEIRA|0.8
113|Música|piano|1.5
114|Sala|poltrona|0.512
115|Sala|poltrona|0.7
116|Esporte/Lazer|PRANCHA SURF|0.3
117|Esporte/Lazer|PRANCHA SURF GG|0.6
118|Sala|puff|0.05
119|Sala|puff bau|0.15
120|Sala|QUADRO GRANDE|0.3
121|Sala|QUADRO PEQUENO|0.1
122|Sala|rack sala|0.6
123|Sala|relógio de pé|0.6
124|Quarto|sapateira|0.33
125|Eletrodomésticos|SECADOURA DE ROUPA|0.6
126|Sala|sofa 2 lugares|0.832
127|Sala|sofá 2 lugares|1.2
128|Sala|sofa 2 lugares bipartido|1.8
129|Sala|sofa 3 lugares|1.36
130|Sala|sofa 3 lugares|1.5
131|Sala|sofa 4 lugares|2.2
132|Sala|SOFA CAMA|1.5
133|Banheiro/Lavanderia|TABUA DE PASSAR|0.2
134|Sala|tapete grande|0.2
135|Sala|tapete pequeno|0.2
136|Sala|TV LCD 55|0.33
137|Sala|TV LCD|0.15
138|Sala|TV LCD 75|0.7
139|Área externa/Jardim|VASO DE FLOR GDE.|0.8
140|Área externa/Jardim|VASO DE FLOR MED.|0.4
141|Área externa/Jardim|VASO DE FLOR PEQ.|0.2
142|Eletrodomésticos|VENTILADOR|0.2
143|Música|VIOLÃO|0.3
144|Eletrodomésticos|frigobar|0.4`;
  const itemCatalog = { "Quarto":[], "Sala":[], "Cozinha":[], "Eletrodomésticos":[], "Escritório":[], "Banheiro/Lavanderia":[], "Área externa/Jardim":[], "Esporte/Lazer":[], "Infantil":[], "Utilidades":[], "Música":[] };
  workbookCatalogData.trim().split("\n").forEach(line=>{
    const [row,category,name,volume]=line.split("|");
    itemCatalog[category].push([name,Number(volume),Number(row)]);
  });
  const customCatalogKey="agostinho-custom-items-v1";
  let customItemCatalog={};
  try{customItemCatalog=JSON.parse(localStorage.getItem(customCatalogKey)||"{}")||{};}catch(_){customItemCatalog={};}
  if(customItemCatalog["Diversos"]?.length){customItemCatalog["Utilidades"]=[...(customItemCatalog["Utilidades"]||[]),...customItemCatalog["Diversos"]];delete customItemCatalog["Diversos"];localStorage.setItem(customCatalogKey,JSON.stringify(customItemCatalog));}
  const catalogItemsFor=category=>(itemCatalog[category]||[]).concat(customItemCatalog[category]||[]);
  function refreshItemPresets(){
    const category=document.getElementById("itemCategory").value;
    const select=document.getElementById("itemPreset");
    select.innerHTML='<option value="">Selecione um item</option>'+catalogItemsFor(category).map((item,i)=>'<option value="'+i+'">'+escapeHtml(item[0])+' — '+number(item[1]).toFixed(3)+' m³</option>').join("");
    document.getElementById("itemVolume").value="0";
  }
  function updateSelectedItem(){
    const category=document.getElementById("itemCategory").value;
    const selected=document.getElementById("itemPreset").value;
    if(selected!==""){
      document.getElementById("itemVolume").value=catalogItemsFor(category)[Number(selected)][1];
    }
  }
  document.getElementById("itemCategory").addEventListener("change",refreshItemPresets);
  document.getElementById("itemPreset").addEventListener("change",updateSelectedItem);
  document.getElementById("showNewCatalogItem").addEventListener("click",()=>{document.getElementById("newCatalogCategory").value=document.getElementById("itemCategory").value;document.getElementById("catalogCreateBox").hidden=false;});
  document.getElementById("cancelNewCatalogItem").addEventListener("click",()=>{document.getElementById("catalogCreateBox").hidden=true;});
  document.getElementById("saveNewCatalogItem").addEventListener("click",()=>{
    const category=document.getElementById("newCatalogCategory").value;
    const name=document.getElementById("newCatalogName").value.trim();
    const volume=number(document.getElementById("newCatalogVolume").value);
    if(!name||volume<=0)return message(document.getElementById("catalogMessage"),"Informe o nome e um volume maior que zero.","error");
    const exists=catalogItemsFor(category).some(item=>item[0].toLocaleLowerCase("pt-BR")===name.toLocaleLowerCase("pt-BR"));
    if(exists)return message(document.getElementById("catalogMessage"),"Esse item já existe nessa categoria.","error");
    customItemCatalog[category]=customItemCatalog[category]||[];
    customItemCatalog[category].push([name,volume]);
    localStorage.setItem(customCatalogKey,JSON.stringify(customItemCatalog));
    document.getElementById("itemCategory").value=category;
    refreshItemPresets();
    const index=catalogItemsFor(category).length-1;
    document.getElementById("itemPreset").value=String(index);
    updateSelectedItem();
    document.getElementById("catalogCreateBox").hidden=true;
    document.getElementById("newCatalogName").value="";
    message(document.getElementById("catalogMessage"),"Item salvo no catálogo deste navegador.","success");
  });
  const extraPackagingNames=["Lonas","Colchonetes","Enchimento","Saco para colchão","Cantoneiras","Cantoneiras macias","Papelão para móveis","Caixas plásticas com tampa","Caixas de papelão","Sacos plásticos","Lacres","Etiquetas","Ferramentas","Estiletes","Caixas para televisão","Cabideiro sustentável","Cabideiro descartável","Carrinhos","Capas de sofá","Capas de colchão"];
  function paymentCalculations(base,alternatives={}){
    const cash=base, debit=base*1.02, credit=base*1.05;
    const three=base*1.1426, six=three*1.045, twelve=six*1.10;
    const rows=[["À vista (W15)",cash,"Pagamento único"],["Débito (W17)",debit,"Pagamento único"],["Crédito à vista (W19)",credit,"Pagamento único"],["3x (Z15)",three,"3 × "+money(three/3)],["6x (Z19)",six,"6 × "+money(six/6)],["12x (Z25)",twelve,"12 × "+money(twelve/12)]];
    if(alternatives.N20!==undefined)rows.push(["Base alternativa (N20)",alternatives.N20,"N18 + 1,995%"]);
    if(alternatives.N19!==undefined)rows.push(["Crédito parcelado alternativo (N19)",alternatives.N19,"N20 + 14%"]);
    if(alternatives.O18!==undefined)rows.push(["Total alternativo O18",alternatives.O18,"N18 + 4%"]);
    if(alternatives.P18!==undefined)rows.push(["Total alternativo P18",alternatives.P18,"N18 + 14,26%"]);
    if(alternatives.Q18!==undefined)rows.push(["Total alternativo Q18",alternatives.Q18,"P18 + 4%"]);
    if(alternatives.Z13!==undefined)rows.push(["Total prazo (Z13)",alternatives.Z13,"Agrupamento de categorias pela coluna Q"]);
    const body=document.getElementById("paymentOptionsBody");
    if(body)body.innerHTML=rows.map(r=>'<tr><td>'+r[0]+'</td><td><strong>'+money(r[1])+'</strong></td><td>'+r[2]+'</td></tr>').join("");
    return {rates:{cash:0,debit:2,credit:5,three_installments:14.26,six_extra_on_three:4.5,twelve_extra_on_six:10},options:rows.map(r=>({method:r[0],total:Number(r[1].toFixed(2)),installment:r[2]}))};
  }
  function quoteCostCalculation(){
    const distance=number(document.getElementById("quoteDistance").value);
    const carDistance=number(document.getElementById("carDistanceKm")?.value);
    const carEfficiency=Math.max(0.1,number(document.getElementById("carFuelEfficiency").value)||8), carPrice=number(document.getElementById("carFuelPrice").value), fuel=distance/7.5*6.8, carFuel=carDistance/carEfficiency*carPrice;
    const helpers=number(document.getElementById("helperCountQuote").value),helperRate=number(document.getElementById("helperRateQuote").value);
    const organizers=number(document.getElementById("organizerCountQuote").value),organizerRate=number(document.getElementById("organizerRateQuote").value);
    const mealsQty=number(document.getElementById("driverMealCost").value);
    const tolls=number(document.getElementById("tollCost").value);
    const freight=number(document.getElementById("freightCost").value);
    const other=number(document.getElementById("otherCost").value);
    const profit=number(document.getElementById("profitValue").value);
    const mountCost=number(document.getElementById("mountCostQuote")?.value);
    const access={origin_floor:number(document.getElementById("originFloor").value),origin_elevator:document.getElementById("originElevator").value==="yes",destination_floor:number(document.getElementById("destinationFloor").value),destination_elevator:document.getElementById("destinationElevator").value==="yes"};
    const operationalEstimates=calculateOperationalEstimates(false);
    const packQty=id=>number(document.getElementById(id).value);
    const N={
      organizer:Math.floor(organizers)*organizerRate, truck_fuel:fuel, tolls, helpers:Math.floor(helpers)*helperRate, car_fuel:carFuel,
      food:mealsQty*30, freight, other, mantas:operationalEstimates.materials.mantas*0,
      bubble:packQty("packQty1")*packQty("packPrice1"), stretch:packQty("packQty0")*packQty("packPrice0"),
      tape:packQty("packQty5")*packQty("packPrice5"), furniture_cardboard:packQty("extraPackQty6")*packQty("extraPackPrice6"),
      boxes:packQty("packQty2")*packQty("packPrice2"), manilha:packQty("packQty3")*packQty("packPrice3"), profit
    };
    const O=Object.fromEntries(Object.entries(N).map(([k,v])=>[k,v*1.075]));
    const P=Object.fromEntries(Object.entries(N).map(([k,v])=>[k,v*1.1426]));
    const Q=Object.fromEntries(Object.entries(P).map(([k,v])=>[k,v*1.06]));
    const transport=O.truck_fuel+O.tolls+O.car_fuel+O.freight;
    const labor=O.helpers+O.food+O.other+O.profit+O.organizer;
    const materials=O.bubble+O.stretch+O.tape+O.furniture_cardboard+O.boxes+O.manilha;
    const subtotalBeforeTax=N.truck_fuel+N.tolls+N.car_fuel+N.freight+N.helpers+N.food+N.other+N.profit+N.organizer+mountCost+N.bubble+N.stretch+N.tape+N.furniture_cardboard+N.boxes+N.manilha;
    const taxRate=0.075;
    const taxAmount=subtotalBeforeTax*taxRate;
    const total=subtotalBeforeTax+taxAmount;
    const prazoTransport=Q.truck_fuel+Q.tolls+Q.car_fuel+Q.freight;
    const prazoLabor=Q.helpers+Q.food+Q.other+Q.profit+Q.organizer;
    const prazoMaterials=Q.bubble+Q.stretch+Q.tape+Q.furniture_cardboard+Q.boxes+Q.manilha;
    // Caminho alternativo da planilha: N18 omite N2 (organizer).
    const N18=Object.entries(N).filter(([k])=>k!=="organizer").reduce((sum,[,v])=>sum+v,0);
    const N20=N18*1.01995, N19=N20*1.14;
    const O18=N18*1.04, P18=N18*1.1426, Q18=P18*1.04;
    const debit=total*1.02, credit=total*1.05, three=total*1.1426, six=three*1.045, twelve=six*1.10;
    const payments=paymentCalculations(total,{N20,N19,O18,P18,Q18,Z13:prazoTransport+prazoLabor+mountCost+prazoMaterials});
    document.getElementById("packingTotal").textContent="Total de embalagens: "+money(N.bubble+N.stretch+N.tape+N.furniture_cardboard+N.boxes+N.manilha);
    document.getElementById("fuelEstimate").textContent="Combustível: caminhão "+money(fuel)+" + carro "+money(carFuel);
    const set=(id,value)=>document.getElementById(id).textContent=money(value);
    set("sumFuel",fuel+carFuel);set("sumHelpers",N.helpers+N.organizer);set("sumMeals",N.food);set("sumTolls",tolls);
    set("sumFreight",freight);set("sumMaterials",N.bubble+N.stretch+N.tape+N.furniture_cardboard+N.boxes+N.manilha);
    set("sumOther",other);set("sumSubtotal",subtotalBeforeTax);set("sumTax",taxAmount);set("sumProfit",profit);
    document.getElementById("quoteAmount").value=total.toFixed(2);
    document.getElementById("quoteAmountDisplay").textContent=money(total);
    return {distance_km:distance,fuel_estimate:fuel+carFuel,payments,cost_breakdown:{payment_options:payments.options,payment_rates:payments.rates,subtotal_before_tax:subtotalBeforeTax,tax_rate:taxRate,tax_amount:taxAmount,vehicle:"truck",access,truck_km:distance,car_km:carDistance,car_fuel_type:document.getElementById("carFuelType").value,car_fuel_efficiency:carEfficiency,car_fuel_price:carPrice,truck_fuel:fuel,car_fuel:carFuel,helpers,helpers_billed:Math.floor(helpers),helper_daily_rate:helperRate,organizers,organizers_billed:Math.floor(organizers),organizer_daily_rate:organizerRate,food_quantity:mealsQty,food_unit_price:30,meals:N.food,labor:N.helpers+N.organizer,tolls,freight,other,mount_cost:mountCost,materials:{bubble_m:packQty("packQty1"),stretch_kg:packQty("packQty0"),tape_m:packQty("packQty5"),furniture_cardboard:packQty("extraPackQty6"),boxes:packQty("packQty2"),manilha_kg:packQty("packQty3")},packaging:[{name:"Plástico-bolha",unit:"m linear",quantity:packQty("packQty1"),unit_price:packQty("packPrice1"),total:N.bubble},{name:"Stretch",unit:"KG",quantity:packQty("packQty0"),unit_price:packQty("packPrice0"),total:N.stretch},{name:"Fita adesiva",unit:"m linear",quantity:packQty("packQty5"),unit_price:packQty("packPrice5"),total:N.tape},{name:"Papelão para móveis",unit:"unidade",quantity:packQty("extraPackQty6"),unit_price:packQty("extraPackPrice6"),total:N.furniture_cardboard},{name:"Caixa de papelão",unit:"unidade",quantity:packQty("packQty2"),unit_price:packQty("packPrice2"),total:N.boxes},{name:"Papel-manilha",unit:"KG",quantity:packQty("packQty3"),unit_price:packQty("packPrice3"),total:N.manilha}],packaging_total:N.bubble+N.stretch+N.tape+N.furniture_cardboard+N.boxes+N.manilha,mantas_quantity:packQty("packQty4"),operational_estimates:operationalEstimates,subtotal:subtotalBeforeTax,profit_value:profit,total,spreadsheet_calculations:{N,O,P,Q,N18,N20,N19,O18,P18,Q18,O19:N19/3,O20:debit,S15:O.truck_fuel+O.tolls+O.freight,T15:P.truck_fuel+P.tolls+P.freight,S16:O.car_fuel,T16:P.car_fuel,S17:O.helpers+O.food+O.other+O.manilha,T17:P.helpers+P.food+P.other+P.manilha,S18:O.mantas+O.bubble+O.stretch+O.tape+O.furniture_cardboard+O.boxes+O.profit,T18:P.mantas+P.bubble+P.stretch+P.tape+P.furniture_cardboard+P.boxes+P.profit,X3:transport,X4:labor,X5:mountCost,X6:materials,X13:total,W15:total,W17:debit,W19:credit,Z15:three,Z19:six,Z25:twelve,Z3:prazoTransport,Z4:prazoLabor,Z5:mountCost,Z6:prazoMaterials,Z13:prazoTransport+prazoLabor+mountCost+prazoMaterials,total_prazo:prazoTransport+prazoLabor+mountCost+prazoMaterials}}};
  }
  function calculateOperationalEstimates(applyToFields=false){
    const rowOf=item=>Number(item.source_row)||0;
    const isBoxItem=item=>rowOf(item)===43||rowOf(item)===44||(!rowOf(item)&&/^(caixa de papel[aã]o|caixa grande)$/i.test(String(item.description||"").trim()));
    const rowVolume=item=>number(item.quantity)*number(item.unit_volume_m3);
    const boxes=quoteItemsDraft.filter(isBoxItem).reduce((sum,item)=>sum+number(item.quantity),0);
    const s5Volume=quoteItemsDraft.filter(item=>rowOf(item)===42||rowOf(item)===43).reduce((sum,item)=>sum+rowVolume(item),0);
    // I1 = SUM(F3:F143)-F43-F44: a linha 144 (frigobar duplicado) fica fora.
    const i1Volume=quoteItemsDraft.filter(item=>{
      const row=rowOf(item);
      return row ? row>=3&&row<=143&&row!==43&&row!==44 : !isBoxItem(item);
    }).reduce((sum,item)=>sum+rowVolume(item),0);
    // S25 = SUM(F8:F146): inclui as caixas e exclui as linhas 3 a 7.
    const s25Volume=quoteItemsDraft.filter(item=>{
      const row=rowOf(item);
      return row ? row>=8&&row<=146 : true;
    }).reduce((sum,item)=>sum+rowVolume(item),0);
    const moveHelpers=i1Volume*0.2;
    const organizers=boxes*0.025;
    const utensilDays=(boxes/3.33)/9;
    const furnitureDays=(s25Volume/1.25)/9;
    const helperCostReference=s25Volume*10;
    const materials={mantas:i1Volume*2,bubble:i1Volume*10+(((40/100)*boxes)*2.5),stretchKg:i1Volume*0.3,tapeMeters:i1Volume*100+(boxes*10),cardboard:i1Volume*4,boxes,manilhaKg:((40/100)*boxes)*0.25};
    if(applyToFields){
      if(!document.getElementById("helperCountQuote").dataset.userEdited)document.getElementById("helperCountQuote").value=moveHelpers;
      if(!document.getElementById("organizerCountQuote").dataset.userEdited)document.getElementById("organizerCountQuote").value=organizers;
      document.getElementById("packUnit0").value="kg";
      document.getElementById("packQtyLabel0").firstChild.textContent="Quantidade (KG)";
      document.getElementById("packPriceLabel0").firstChild.textContent="Preço por KG (R$)";
      document.getElementById("packQty0").step="0.01";if(!document.getElementById("packQty0").dataset.userEdited)document.getElementById("packQty0").value=materials.stretchKg;
      if(!document.getElementById("packQty4").dataset.userEdited)document.getElementById("packQty4").value=materials.mantas;
      document.getElementById("packQtyLabel1").firstChild.textContent="Metros lineares";
      document.getElementById("packPriceLabel1").firstChild.textContent="Preço por metro linear (R$)";
      document.getElementById("packQty1").step="0.01";if(!document.getElementById("packQty1").dataset.userEdited)document.getElementById("packQty1").value=materials.bubble;
      if(!document.getElementById("packQty2").dataset.userEdited)document.getElementById("packQty2").value=materials.boxes;
      if(!document.getElementById("packQty3").dataset.userEdited)document.getElementById("packQty3").value=materials.manilhaKg;
      document.getElementById("packQtyLabel5").firstChild.textContent="Metros lineares";
      document.getElementById("packPriceLabel5").firstChild.textContent="Preço por metro linear (R$)";
      document.getElementById("packQty5").step="0.01";if(!document.getElementById("packQty5").dataset.userEdited)document.getElementById("packQty5").value=materials.tapeMeters;
      if(!document.getElementById("extraPackQty6").dataset.userEdited)document.getElementById("extraPackQty6").value=materials.cardboard;
    }
    document.getElementById("packingHelpersHint").textContent="Tempo de embalagem: caixas "+utensilDays.toFixed(3)+" dia(s); móveis "+furnitureDays.toFixed(3)+" dia(s). Referência M75: "+helperCostReference.toFixed(2)+" (S25 × 10).";
    document.getElementById("organizerEstimateHint").textContent=boxes+" caixa(s) (linhas 43 e 44); fórmula: M15 × 0,025 = "+organizers+" organizer(s).";
    return {boxes,s5_volume_m3:s5Volume,s27_boxes:boxes,i1_volume_m3:i1Volume,s25_volume_m3:s25Volume,move_helpers:moveHelpers,organizers,utensil_packing_days:utensilDays,furniture_packing_days:furnitureDays,helper_cost_reference:helperCostReference,materials};
  }
  const operationActivityOptions=["Vistoria","Embalagem","Desmontagem","Carregamento","Viagem/transporte","Descarregamento/entrega","Montagem","Outro"];
  function renderOperationDays(){
    const host=document.getElementById("operationDaysList");
    if(!host)return;
    host.innerHTML=operationDays.map((day,index)=>{
      const linked=(day.trip_numbers||[]).map(Number);
      const tripChecks=tripNumbers.map(n=>'<label class="operation-trip-option"><input type="checkbox" data-operation-day="'+index+'" data-operation-trip="'+n+'" '+(linked.includes(n)?'checked':'')+'> Viagem '+n+'</label>').join('');
      return '<article class="operation-day-card"><div class="operation-day-heading"><strong>Dia '+(index+1)+'</strong><button type="button" class="table-action danger" data-remove-operation-day="'+index+'" '+(operationDays.length===1?'disabled':'')+'>Excluir dia</button></div><div class="operation-day-fields"><label>Data<input type="date" required data-operation-day="'+index+'" data-operation-field="date" value="'+escapeHtml(day.date||'')+'"></label><label>Atividade<select data-operation-day="'+index+'" data-operation-field="activity">'+operationActivityOptions.map(option=>'<option value="'+escapeHtml(option)+'" '+(day.activity===option?'selected':'')+'>'+escapeHtml(option)+'</option>').join('')+'</select></label><label>Horário (opcional)<input type="time" data-operation-day="'+index+'" data-operation-field="time" value="'+escapeHtml(day.time||'')+'"></label><label>Detalhe da atividade (opcional)<input type="text" maxlength="160" data-operation-day="'+index+'" data-operation-field="activity_detail" value="'+escapeHtml(day.activity_detail||'')+'" placeholder="Ex.: embalar cozinha e sala"></label><div class="operation-day-notes"><b>Viagens relacionadas a este dia</b><div class="operation-trip-options">'+(tripChecks||'<small>Adicione uma viagem na seção de cubagem.</small>')+'</div></div><label class="operation-day-notes">Observações<textarea rows="2" maxlength="1000" data-operation-day="'+index+'" data-operation-field="notes" placeholder="Informações para a equipe">'+escapeHtml(day.notes||'')+'</textarea></label></div></article>';
    }).join('');
  }
  document.getElementById("operationDaysList").addEventListener("input",event=>{
    const field=event.target.dataset.operationField,index=Number(event.target.dataset.operationDay);
    if(field&&operationDays[index])operationDays[index][field]=event.target.value;
  });
  document.getElementById("operationDaysList").addEventListener("change",event=>{
    const index=Number(event.target.dataset.operationDay);
    if(event.target.dataset.operationTrip&&operationDays[index]){
      const trip=Number(event.target.dataset.operationTrip);
      const linked=new Set((operationDays[index].trip_numbers||[]).map(Number));
      if(event.target.checked)linked.add(trip);else linked.delete(trip);
      operationDays[index].trip_numbers=[...linked].sort((a,b)=>a-b);
      return;
    }
    const field=event.target.dataset.operationField;
    if(field&&operationDays[index])operationDays[index][field]=event.target.value;
  });
  document.getElementById("operationDaysList").addEventListener("click",event=>{
    const button=event.target.closest("[data-remove-operation-day]");
    if(!button||operationDays.length<=1)return;
    operationDays.splice(Number(button.dataset.removeOperationDay),1);
    renderOperationDays();
  });
  document.getElementById("addOperationDayButton").addEventListener("click",()=>{
    operationDays.push({activity:"Viagem/transporte",activity_detail:"",date:"",time:"",notes:"",trip_numbers:[]});
    renderOperationDays();
  });
  function renderTripTabs() {
    const tabs=document.getElementById("tripTabs");
    if(!tabs)return;
    tabs.innerHTML=tripNumbers.map(n=>{
      const items=quoteItemsDraft.filter(it=>number(it.trip_number)===n);
      const volume=items.reduce((sum,it)=>sum+number(it.quantity)*number(it.unit_volume_m3),0);
      return '<button type="button" class="trip-tab'+(n===activeTripNumber?' active':'')+'" role="tab" aria-selected="'+(n===activeTripNumber?'true':'false')+'" data-trip-number="'+n+'"><strong>Viagem '+n+'</strong><small>'+items.length+' tipo(s) de item · '+volume.toFixed(2).replace(".",",")+' m³</small></button>';
    }).join("");
    document.getElementById("removeTripButton").disabled=tripNumbers.length<=1;
  }
  function renderQuoteItems() {
    const body=document.getElementById("quoteItemsBody");
    const currentItems=quoteItemsDraft.map((it,index)=>({...it,_draftIndex:index})).filter(it=>number(it.trip_number)===activeTripNumber);
    if(!currentItems.length) body.innerHTML='<tr><td colspan="5" class="empty-cell">Adicione os itens desta viagem.</td></tr>';
    else body.innerHTML=currentItems.map(it=>'<tr><td><small>'+escapeHtml(it.category||"Diversos")+'</small><br>'+escapeHtml(it.description)+'</td><td>'+it.quantity+'</td><td>'+number(it.unit_volume_m3).toFixed(3)+'</td><td>'+(number(it.quantity)*number(it.unit_volume_m3)).toFixed(3)+'</td><td><button class="table-action danger" type="button" data-remove-item="'+it._draftIndex+'">Remover</button></td></tr>').join("");
    const total=quoteItemsDraft.reduce((sum,it)=>sum+number(it.quantity)*number(it.unit_volume_m3),0);
    const count=quoteItemsDraft.reduce((sum,it)=>sum+number(it.quantity),0);
    document.getElementById("quoteVolumeTotal").innerHTML="<span>VOLUME TOTAL DA MUDANÇA · "+count.toLocaleString("pt-BR")+" item(ns) em "+tripNumbers.length+" viagem(ns)</span><strong>"+total.toFixed(3).replace(".",",")+" m³</strong>";
    renderTripTabs();
    calculateOperationalEstimates(true);
    quoteCostCalculation();
  }
  document.getElementById("tripTabs").addEventListener("click",event=>{
    const tab=event.target.closest("[data-trip-number]");
    if(!tab)return;
    activeTripNumber=number(tab.dataset.tripNumber);
    renderQuoteItems();
  });
  document.getElementById("addTripButton").addEventListener("click",()=>{
    const next=Math.max(0,...tripNumbers)+1;
    tripNumbers.push(next);
    activeTripNumber=next;
    renderQuoteItems();
    renderOperationDays();
  });
  document.getElementById("removeTripButton").addEventListener("click",()=>{
    if(tripNumbers.length<=1)return;
    if(!window.confirm("Excluir a Viagem "+activeTripNumber+" e todos os itens cadastrados nela?"))return;
    quoteItemsDraft=quoteItemsDraft.filter(it=>number(it.trip_number)!==activeTripNumber);
    tripNumbers=tripNumbers.filter(n=>n!==activeTripNumber).map(n=>n>activeTripNumber?n-1:n);
    quoteItemsDraft.forEach(it=>{if(number(it.trip_number)>activeTripNumber)it.trip_number=number(it.trip_number)-1;});
    activeTripNumber=Math.min(activeTripNumber,Math.max(...tripNumbers));
    operationDays.forEach(day=>{day.trip_numbers=(day.trip_numbers||[]).filter(n=>Number(n)!==activeTripNumber).map(n=>Number(n)>activeTripNumber?Number(n)-1:Number(n));});
    renderQuoteItems();
    renderOperationDays();
  });
  const autoEstimateInputs=["helperCountQuote","organizerCountQuote","packQty0","packQty1","packQty2","packQty3","packQty5","extraPackQty6"];
   const costInputs=["quoteDistance","carDistanceKm","carFuelEfficiency","carFuelPrice","mountCostQuote","helperCountQuote","helperRateQuote","organizerCountQuote","organizerRateQuote","driverMealCost","tollCost","freightCost","otherCost","profitValue",... [0,1,2,3,5].flatMap(i=>["packQty"+i,"packPrice"+i]),...["extraPackQty0","extraPackPrice0","extraPackQty1","extraPackPrice1","extraPackQty2","extraPackPrice2","extraPackQty3","extraPackPrice3","extraPackQty4","extraPackPrice4","extraPackQty5","extraPackPrice5","extraPackQty6","extraPackPrice6","extraPackQty7","extraPackPrice7","extraPackQty8","extraPackPrice8","extraPackQty9","extraPackPrice9","extraPackQty10","extraPackPrice10","extraPackQty11","extraPackPrice11","extraPackQty12","extraPackPrice12","extraPackQty13","extraPackPrice13","extraPackQty14","extraPackPrice14","extraPackQty15","extraPackPrice15","extraPackQty16","extraPackPrice16","extraPackQty17","extraPackPrice17","extraPackQty18","extraPackPrice18","extraPackQty19","extraPackPrice19"],...["rateCash","rateDebit","rateCredit","rateCardGeneral","rate3x","rate6xFree","rate6xExtra","rate12xExtra"]];
  costInputs.forEach(id=>document.getElementById(id).addEventListener("input",()=>{if(autoEstimateInputs.includes(id))document.getElementById(id).dataset.userEdited="1";quoteCostCalculation();}));
  document.getElementById("packQty4").addEventListener("input",()=>{document.getElementById("packQty4").dataset.userEdited="1";quoteCostCalculation();});
  document.getElementById("carFuelType").addEventListener("change",quoteCostCalculation);
  document.getElementById("packUnit0").addEventListener("change",()=>{const kg=document.getElementById("packUnit0").value==="kg";document.getElementById("packQtyLabel0").firstChild.textContent=kg?"Quilos (kg)":"Quantidade";document.getElementById("packPriceLabel0").firstChild.textContent=kg?"Preço por kg (R$)":"Preço por unidade (R$)";document.getElementById("packQty0").step=kg?"0.1":"1";quoteCostCalculation();});
  document.getElementById("carFuelType").addEventListener("change",quoteCostCalculation);
  let routeStops={origins:[{}],destinations:[{}]};
  function addressBlock(type,index,item={}){
    const label=type==="origin"?"Origem":"Destino",prefix=type+"-"+index;
    return '<div class="address-block route-stop-card"><strong>'+label+' '+(index+1)+'</strong>'+(index>0?'<button type="button" class="table-action danger" data-remove-stop="'+type+'" data-stop-index="'+index+'">Remover</button>':'')+'<div class="address-grid"><label>CEP<span class="cep-row"><input data-stop-field="cep" data-stop-type="'+type+'" data-stop-index="'+index+'" inputmode="numeric" maxlength="9" placeholder="00000-000" value="'+escapeHtml(item.cep||'')+'"><button type="button" class="secondary-button cep-button" data-cep-stop="'+type+'" data-stop-index="'+index+'">Buscar CEP</button></span></label><label>Rua / logradouro<input data-stop-field="street" data-stop-type="'+type+'" data-stop-index="'+index+'" maxlength="180" placeholder="Nome da rua" value="'+escapeHtml(item.street||'')+'"></label><label>Número<input data-stop-field="number" data-stop-type="'+type+'" data-stop-index="'+index+'" maxlength="20" placeholder="Número" value="'+escapeHtml(item.number||'')+'"></label><label>Complemento<input data-stop-field="complement" data-stop-type="'+type+'" data-stop-index="'+index+'" maxlength="80" placeholder="Apto, bloco, casa..." value="'+escapeHtml(item.complement||'')+'"></label><label>Bairro<input data-stop-field="neighborhood" data-stop-type="'+type+'" data-stop-index="'+index+'" maxlength="100" placeholder="Bairro" value="'+escapeHtml(item.neighborhood||'')+'"></label><label>Cidade<input data-stop-field="city" data-stop-type="'+type+'" data-stop-index="'+index+'" maxlength="100" placeholder="Cidade" value="'+escapeHtml(item.city||'')+'"></label><label>Estado (UF)<input data-stop-field="state" data-stop-type="'+type+'" data-stop-index="'+index+'" maxlength="2" placeholder="SP" value="'+escapeHtml(item.state||'')+'"></label></div></div>';
  }
  function renderRouteStops(){document.getElementById("originsList").innerHTML=routeStops.origins.map((x,i)=>addressBlock("origin",i,x)).join("");document.getElementById("destinationsList").innerHTML=routeStops.destinations.map((x,i)=>addressBlock("destination",i,x)).join("");}
  function collectRouteStops(){const collect=type=>[...document.querySelectorAll('[data-stop-type="'+type+'"][data-stop-field]')].reduce((arr,input)=>{const i=Number(input.dataset.stopIndex);arr[i]=arr[i]||{};arr[i][input.dataset.stopField]=input.value.trim();return arr;},[]).filter(Boolean);return {origins:collect("origin"),destinations:collect("destination")};}
  function stopAddress(item){return [item.street,item.number,item.complement,item.neighborhood,item.city,item.state,"Brasil"].filter(Boolean).join(", ");}
  function fullAddress(which){const stops=collectRouteStops()[which==="origin"?"origins":"destinations"];return stops.length?stopAddress(stops[0]):"";}
  document.getElementById("addOriginButton").addEventListener("click",()=>{routeStops.origins=collectRouteStops().origins;routeStops.origins.push({});renderRouteStops();});
  document.getElementById("addDestinationButton").addEventListener("click",()=>{routeStops.destinations=collectRouteStops().destinations;routeStops.destinations.push({});renderRouteStops();});
  document.getElementById("quoteForm").addEventListener("click",event=>{const b=event.target.closest("[data-remove-stop]");if(!b)return;routeStops=collectRouteStops();const type=b.dataset.removeStop==="origin"?"origins":"destinations";routeStops[type].splice(Number(b.dataset.stopIndex),1);if(!routeStops[type].length)routeStops[type].push({});renderRouteStops();updateRouteLink();});
  async function lookupCep(type,index){const input=document.querySelector('[data-stop-field="cep"][data-stop-type="'+type+'"][data-stop-index="'+index+'"]');const cep=input.value.replace(/\\D/g,"");const status=document.getElementById("routeMessage");if(cep.length!==8)return message(status,"Informe um CEP válido com 8 números.","error");message(status,"Consultando CEP...");try{const r=await fetch("https://viacep.com.br/ws/"+cep+"/json/");if(!r.ok)throw new Error();const d=await r.json();if(d.erro)throw new Error();const set=(field,value)=>{const el=document.querySelector('[data-stop-field="'+field+'"][data-stop-type="'+type+'"][data-stop-index="'+index+'"]');if(el)el.value=value||"";};set("street",d.logradouro);set("neighborhood",d.bairro);set("city",d.localidade);set("state",d.uf);updateRouteLink();message(status,"CEP localizado. Confira e complete número e complemento.","success");}catch(_){message(status,"CEP não encontrado. Preencha o endereço manualmente.","error");}}
  document.getElementById("quoteForm").addEventListener("click",event=>{const b=event.target.closest("[data-cep-stop]");if(b)lookupCep(b.dataset.cepStop,Number(b.dataset.stopIndex));});
  document.getElementById("quoteForm").addEventListener("input",event=>{if(event.target.matches("[data-stop-field]"))updateRouteLink();});
  function updateRouteLink(){const link=document.getElementById("openRouteMap");const stops=collectRouteStops();const all=[...stops.origins.map(stopAddress),...stops.destinations.map(stopAddress)].filter(Boolean);if(all.length>=2)link.href="https://www.google.com/maps/dir/?api=1&origin="+encodeURIComponent("Rua Bogotá 382, Vila Viana, Barueri, São Paulo, Brasil")+"&destination="+encodeURIComponent("Rua Bogotá 382, Vila Viana, Barueri, São Paulo, Brasil")+"&waypoints="+encodeURIComponent(all.join("|"))+"&travelmode=driving";else link.href="https://www.google.com/maps";}
  document.getElementById("quoteDistance").addEventListener("input",()=>{document.getElementById("carDistanceKm").value=document.getElementById("quoteDistance").value;quoteCostCalculation();});
  refreshItemPresets();
  refreshItemPresets();
  function openQuoteForm() {
    document.getElementById("quoteForm").reset(); operationDays=[{activity:"Viagem/transporte",activity_detail:"",date:"",time:"",notes:""}]; renderOperationDays(); routeStops={origins:[{}],destinations:[{}]}; renderRouteStops();
    document.getElementById("quoteId").value="";
    document.getElementById("quoteAmount").value="0";
    document.getElementById("quoteDistance").value="0";
    document.getElementById("fuelEfficiency").value="7.5";
    document.getElementById("fuelPrice").value="6.80";
    document.getElementById("originFloor").value="0";
    document.getElementById("originElevator").value="yes";
    document.getElementById("destinationFloor").value="0";
    document.getElementById("destinationElevator").value="yes";
    document.getElementById("helperCountQuote").value="0";
    document.getElementById("helperRateQuote").value="225";
    document.getElementById("organizerCountQuote").value="0";
    document.getElementById("organizerRateQuote").value="300";
    document.getElementById("packUnit0").value="kg";
    document.getElementById("packQtyLabel0").firstChild.textContent="Quilos (kg)";
    document.getElementById("packPriceLabel0").firstChild.textContent="Preço por kg (R$)";
    document.getElementById("packQty0").step="0.1";
    document.getElementById("packQtyLabel1").firstChild.textContent="Metros";
    document.getElementById("packPriceLabel1").firstChild.textContent="Preço por metro (R$)";
    document.getElementById("packQty1").step="1";
    document.getElementById("packQtyLabel5").firstChild.textContent="Metros";
    document.getElementById("packPriceLabel5").firstChild.textContent="Preço por metro (R$)";
    document.querySelectorAll("[data-user-edited]").forEach(el=>delete el.dataset.userEdited);
     document.getElementById("packQty4").dataset.userEdited="";
    document.getElementById("driverMealCost").value="0";
    document.getElementById("tollCost").value="0";
    document.getElementById("freightCost").value="0";
    document.getElementById("otherCost").value="0";
    document.getElementById("profitValue").value="0";
    [0,1,2,3,5].forEach(i=>{document.getElementById("packQty"+i).value="0";document.getElementById("packPrice"+i).value=({0:"40",1:"1",2:"3.75",3:"7",5:"0.062"})[i];});
    document.getElementById("extraPackPrice6").value="2.25";
    document.getElementById("carDistanceKm").value="0";document.getElementById("carFuelType").value="gasoline";document.getElementById("carFuelEfficiency").value="8";document.getElementById("carFuelPrice").value="4.10";document.getElementById("mountCostQuote").value="0";
    document.getElementById("extraPackQty0").value="0";
    document.getElementById("extraPackPrice0").value="0";
    document.getElementById("extraPackQty1").value="0";
    document.getElementById("extraPackPrice1").value="0";
    document.getElementById("extraPackQty2").value="0";
    document.getElementById("extraPackPrice2").value="0";
    document.getElementById("extraPackQty3").value="0";
    document.getElementById("extraPackPrice3").value="0";
    document.getElementById("extraPackQty4").value="0";
    document.getElementById("extraPackPrice4").value="0";
    document.getElementById("extraPackQty5").value="0";
    document.getElementById("extraPackPrice5").value="0";
    document.getElementById("extraPackQty6").value="0";
    document.getElementById("extraPackPrice6").value="0";
    document.getElementById("extraPackQty7").value="0";
    document.getElementById("extraPackPrice7").value="0";
    document.getElementById("extraPackQty8").value="0";
    document.getElementById("extraPackPrice8").value="0";
    document.getElementById("extraPackQty9").value="0";
    document.getElementById("extraPackPrice9").value="0";
    document.getElementById("extraPackQty10").value="0";
    document.getElementById("extraPackPrice10").value="0";
    document.getElementById("extraPackQty11").value="0";
    document.getElementById("extraPackPrice11").value="0";
    document.getElementById("extraPackQty12").value="0";
    document.getElementById("extraPackPrice12").value="0";
    document.getElementById("extraPackQty13").value="0";
    document.getElementById("extraPackPrice13").value="0";
    document.getElementById("extraPackQty14").value="0";
    document.getElementById("extraPackPrice14").value="0";
    document.getElementById("extraPackQty15").value="0";
    document.getElementById("extraPackPrice15").value="0";
    document.getElementById("extraPackQty16").value="0";
    document.getElementById("extraPackPrice16").value="0";
    document.getElementById("extraPackQty17").value="0";
    document.getElementById("extraPackPrice17").value="0";
    document.getElementById("extraPackQty18").value="0";
    document.getElementById("extraPackPrice18").value="0";
    document.getElementById("extraPackQty19").value="0";
    document.getElementById("extraPackPrice19").value="0";
    quoteItemsDraft=[];
    tripNumbers=[1];
    activeTripNumber=1;
    renderTripTabs();
    refreshItemPresets();
    updateRouteLink();
    renderQuoteItems();
    message(document.getElementById("quoteFormMessage"),"");
    document.getElementById("quoteFormCard").hidden=false;
    refreshQuoteClientOptions();
    document.getElementById("quoteFormCard").scrollIntoView({behavior:"smooth"});
  }
  document.getElementById("newQuoteButton").addEventListener("click",openQuoteForm);
  function editQuoteForm(q){
    openQuoteForm();
    document.getElementById("quoteId").value=q.id;
    document.getElementById("quoteFormTitle").textContent="Editar orçamento #"+q.quote_number;
    document.getElementById("saveQuoteButton").textContent="Salvar alterações";
    document.getElementById("quoteClient").value=q.client_id||"";
    document.getElementById("quoteType").value=q.move_type||"Residencial";
    document.getElementById("quoteDate").value=q.planned_date||"";
    document.getElementById("quoteNotes").value=q.notes||"";
    const cost=q.cost_breakdown||{},access=cost.access||{},route=cost.route_stops||{};
    operationDays=Array.isArray(cost.operation_days)&&cost.operation_days.length?cost.operation_days.map(day=>({activity:day.activity||"Viagem/transporte",activity_detail:day.activity_detail||"",date:day.date||"",time:day.time||"",notes:day.notes||"",trip_numbers:Array.isArray(day.trip_numbers)?day.trip_numbers.map(Number):[]})):[{activity:"Viagem/transporte",activity_detail:"",date:q.planned_date||"",time:"",notes:"",trip_numbers:[]}];
    renderOperationDays();
    const legacyStop=(address,city)=>{const parts=String(address||"").split(",").map(x=>x.trim());const cityParts=String(city||"").split(" - ");return {street:parts[0]||"",number:parts[1]||"",complement:parts[2]||"",neighborhood:parts[3]||"",city:cityParts[0]||parts[4]||"",state:cityParts[1]||parts[5]||""};};
    routeStops={origins:Array.isArray(route.origins)&&route.origins.length?route.origins.map(x=>({...x})):[legacyStop(q.origin_address,q.origin_city)],destinations:Array.isArray(route.destinations)&&route.destinations.length?route.destinations.map(x=>({...x})):[legacyStop(q.destination_address,q.destination_city)]};
    renderRouteStops();
    document.getElementById("quoteDistance").value=number(q.distance_km??cost.truck_km);
    document.getElementById("carDistanceKm").value=number(cost.car_km);
    document.getElementById("carFuelType").value=cost.car_fuel_type||"gasoline";
    document.getElementById("carFuelEfficiency").value=number(cost.car_fuel_efficiency)||8;
    document.getElementById("carFuelPrice").value=number(cost.car_fuel_price)||4.10;
    document.getElementById("originFloor").value=number(access.origin_floor);
    document.getElementById("originElevator").value=access.origin_elevator===false?"no":"yes";
    document.getElementById("destinationFloor").value=number(access.destination_floor);
    document.getElementById("destinationElevator").value=access.destination_elevator===false?"no":"yes";
    document.getElementById("helperCountQuote").value=number(cost.helpers);document.getElementById("helperCountQuote").dataset.userEdited="1";
     document.getElementById("helperRateQuote").value=number(cost.helper_daily_rate)||225;
     document.getElementById("organizerCountQuote").value=number(cost.organizers);document.getElementById("organizerCountQuote").dataset.userEdited="1";
     document.getElementById("organizerRateQuote").value=number(cost.organizer_daily_rate)||300;
     document.getElementById("driverMealCost").value=number(cost.food_quantity??(number(cost.meals)/30));
    document.getElementById("tollCost").value=number(cost.tolls);
    document.getElementById("freightCost").value=number(cost.freight);
    document.getElementById("otherCost").value=number(cost.other);
    document.getElementById("mountCostQuote").value=number(cost.mount_cost);
    document.getElementById("profitValue").value=number(cost.profit_value??cost.profit);
    document.getElementById("packQty4").value=number(cost.mantas_quantity);
    document.getElementById("packQty4").dataset.userEdited="1";
    const packaging=cost.packaging||[];
    const setPackaging=(name,qtyId,priceId)=>{const p=packaging.find(x=>String(x.name||"").toLocaleLowerCase("pt-BR")===name.toLocaleLowerCase("pt-BR"));if(p){document.getElementById(qtyId).value=number(p.quantity);if(priceId)document.getElementById(priceId).value=number(p.unit_price);}};
    setPackaging("Stretch","packQty0","packPrice0");setPackaging("Plástico-bolha","packQty1","packPrice1");setPackaging("Caixa de papelão","packQty2","packPrice2");setPackaging("Papel-manilha","packQty3","packPrice3");setPackaging("Fita adesiva","packQty5","packPrice5");setPackaging("Papelão para móveis","extraPackQty6","extraPackPrice6");
     ["packQty0","packQty1","packQty2","packQty3","packQty5","extraPackQty6"].forEach(id=>document.getElementById(id).dataset.userEdited="1");
    quoteItemsDraft=(q.quote_items||[]).map(it=>{const match=catalogItemsFor(it.category||"").find(x=>x[0]===it.description);return {category:it.category||"Diversos",description:it.description,quantity:number(it.quantity),unit_volume_m3:number(it.unit_volume_m3),trip_number:Math.max(1,number(it.trip_number)||1),source_row:match?.[2]||null};});
    tripNumbers=Array.from({length:Math.max(1,...quoteItemsDraft.map(it=>it.trip_number))},(_,i)=>i+1);
    activeTripNumber=1;
    calculateOperationalEstimates(true);renderQuoteItems();updateRouteLink();
    document.getElementById("quoteFormCard").hidden=false;document.getElementById("quoteFormCard").scrollIntoView({behavior:"smooth"});
    message(document.getElementById("quoteFormMessage"),"Edite os campos necessários e salve as alterações.");
  }
  document.getElementById("cancelQuoteButton").addEventListener("click",()=>{document.getElementById("quoteFormCard").hidden=true;document.getElementById("quoteId").value="";document.getElementById("quoteFormTitle").textContent="Novo orçamento";document.getElementById("saveQuoteButton").textContent="Salvar orçamento";});
  document.getElementById("addQuoteItem").addEventListener("click",()=>{
    const category=document.getElementById("itemCategory").value;
    const selected=document.getElementById("itemPreset").value;
    const selectedItem=selected!==""?catalogItemsFor(category)[Number(selected)]:null;
    const description=selectedItem?selectedItem[0]:"";
    const quantity=number(document.getElementById("itemQuantity").value);
    const volume=number(document.getElementById("itemVolume").value);
    if(!description||quantity<=0||volume<0) return message(document.getElementById("quoteFormMessage"),"Selecione um item cadastrado e informe quantidade e volume.","error");
    quoteItemsDraft.push({category,description,quantity,unit_volume_m3:volume,trip_number:activeTripNumber,source_row:selectedItem?.[2]||null});
    calculateOperationalEstimates(true);
    document.getElementById("itemPreset").value="";
    document.getElementById("itemVolume").value="0";
    renderQuoteItems();
  });
  document.getElementById("quoteItemsBody").addEventListener("click",event=>{
    const index=event.target.dataset.removeItem;
    if(index!==undefined){quoteItemsDraft.splice(Number(index),1);calculateOperationalEstimates(true);renderQuoteItems();}
  });
  async function loadQuotes() {
    if(!currentUser)return;
    const {data,error}=await client.from("quotes").select("id,quote_number,client_id,status,move_type,origin_address,origin_city,destination_address,destination_city,planned_date,estimated_volume_m3,total_amount,notes,distance_km,fuel_estimate,cost_breakdown,created_at,clients(name),quote_items(id,description,category,quantity,unit_volume_m3,total_volume_m3,trip_number)").order("created_at",{ascending:false});
    if(error){message(document.getElementById("quotesMessage"),"Não foi possível carregar os orçamentos. Confira as permissões.","error");return;}
    quotesCache=data||[];
    const term=(document.getElementById("quoteSearch").value||"").trim().toLocaleLowerCase("pt-BR");
    const filtered=quotesCache.filter(q=>String(q.quote_number).includes(term)||(q.clients?.name||"").toLocaleLowerCase("pt-BR").includes(term));
    document.getElementById("quoteCount").textContent=quotesCache.length+" orçamento(s)";
    document.getElementById("quotesTableBody").innerHTML=filtered.length?filtered.map(q=>'<tr><td><strong>#'+q.quote_number+'</strong></td><td>'+escapeHtml(q.clients?.name||"—")+'</td><td>'+dateBR(q.planned_date)+'</td><td>'+number(q.estimated_volume_m3).toFixed(2)+' m³</td><td>'+money(q.total_amount)+'</td><td><select class="quote-status" data-status-id="'+q.id+'" aria-label="Status do orçamento">'+["draft","sent","approved","rejected","expired","cancelled"].map(s=>'<option value="'+s+'" '+(q.status===s?"selected":"")+'>'+quoteStatusLabel(s)+'</option>').join("")+'</select></td><td class="row-actions"><button class="table-action" data-edit-quote="'+q.id+'">Editar</button><button class="table-action" data-print-quote="'+q.id+'">PDF cliente</button><button class="table-action" data-print-internal="'+q.id+'">PDF interno</button><button class="table-action" data-schedule-quote="'+q.id+'">Agendar</button><button class="table-action danger" data-delete-quote="'+q.id+'">Excluir</button></td></tr>').join(""):'<tr><td colspan="7" class="empty-cell">Nenhum orçamento cadastrado.</td></tr>';
    refreshQuoteClientOptions();
    renderLoadPlanning();
  }
  document.getElementById("quoteSearch").addEventListener("input",loadQuotes);
  document.getElementById("quoteForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const button=document.getElementById("saveQuoteButton");button.disabled=true;
    const clientId=document.getElementById("quoteClient").value;
    if(!clientId){button.disabled=false;return message(document.getElementById("quoteFormMessage"),"Selecione um cliente.","error");}
    if(operationDays.some(day=>!day.date)){button.disabled=false;return message(document.getElementById("quoteFormMessage"),"Informe a data de todos os dias da programação. O horário continua opcional.","error");}
    const volume=quoteItemsDraft.reduce((s,it)=>s+number(it.quantity)*number(it.unit_volume_m3),0);
    const editingId=document.getElementById("quoteId").value;
    const originalQuote=editingId?quotesCache.find(q=>q.id===editingId):null;
    const payload={client_id:clientId,status:originalQuote?.status||"draft",move_type:document.getElementById("quoteType").value,origin_address:fullAddress("origin")||null,origin_city:[collectRouteStops().origins[0]?.city,collectRouteStops().origins[0]?.state].filter(Boolean).join(" - ")||null,destination_address:fullAddress("destination")||null,destination_city:[collectRouteStops().destinations[0]?.city,collectRouteStops().destinations[0]?.state].filter(Boolean).join(" - ")||null,planned_date:operationDays.find(day=>day.date)?.date||document.getElementById("quoteDate").value||null,total_amount:number(document.getElementById("quoteAmount").value),estimated_volume_m3:volume,distance_km:quoteCostCalculation().distance_km,fuel_estimate:quoteCostCalculation().fuel_estimate,cost_breakdown:{...quoteCostCalculation().cost_breakdown,route_stops:collectRouteStops(),operation_days:operationDays.map((day,index)=>({...day,trip_numbers:(day.trip_numbers||[]).map(Number),day_number:index+1}))},notes:document.getElementById("quoteNotes").value.trim()||null,created_by:currentUser.id};
    try{
      let quoteId=editingId;
      if(editingId){
        const {error}=await client.from("quotes").update(payload).eq("id",editingId);
        if(error)throw error;
      }else{
        const {data,error}=await client.from("quotes").insert(payload).select("id").single();
        if(error)throw error;
        quoteId=data.id;
      }
      const oldItems=originalQuote?.quote_items||[];
      if(quoteItemsDraft.length){
        const rows=quoteItemsDraft.map(it=>({quote_id:quoteId,description:it.description,category:it.category,quantity:it.quantity,unit_volume_m3:it.unit_volume_m3,trip_number:it.trip_number||1}));
        const result=await client.from("quote_items").insert(rows);
        if(result.error)throw result.error;
      }
      if(oldItems.length){
        const removed=await client.from("quote_items").delete().in("id",oldItems.map(it=>it.id));
        if(removed.error)throw removed.error;
      }
      await logActivity(editingId?"Orçamento atualizado":"Orçamento criado",{numero:originalQuote?.quote_number,valor:payload.total_amount,volume_m3:volume},{quote_id:quoteId});
      document.getElementById("quoteFormCard").hidden=true;
      message(document.getElementById("quotesMessage"),editingId?"Orçamento atualizado com sucesso.":"Orçamento salvo com sucesso.","success");
      document.getElementById("quoteId").value="";
      document.getElementById("quoteFormTitle").textContent="Novo orçamento";
      document.getElementById("saveQuoteButton").textContent="Salvar orçamento";
      await loadQuotes();
    }catch(err){message(document.getElementById("quoteFormMessage"),"Falha ao salvar. "+(err.message||"Verifique os dados e permissões."),"error");}
    finally{button.disabled=false;}
  });
  document.getElementById("quotesTableBody").addEventListener("change",async event=>{
    const id=event.target.dataset.statusId;if(!id)return;
    const status=event.target.value;
    const {error}=await client.from("quotes").update({status,updated_at:new Date().toISOString()}).eq("id",id);
    if(error){message(document.getElementById("quotesMessage"),"Não foi possível atualizar o status.","error");return;}
    await logActivity("Status do orçamento alterado",{status},{quote_id:id});
    message(document.getElementById("quotesMessage"),"Status atualizado.","success");
    await loadQuotes();
  });
  function printQuote(q,internal=false){
    const items=q.quote_items||[];
    const cost=q.cost_breakdown||{};
    const access=cost.access||{};
    const w=window.open("","_blank","width=1000,height=800");
    if(!w){message(document.getElementById("quotesMessage"),"Permita a abertura de janelas para gerar o PDF.", "error");return;}
    // Deixa a janela imediatamente utilizável; se a montagem falhar, o usuário verá o erro.
    w.document.open();
    w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Preparando documento</title><style>body{font:16px Arial;padding:32px;color:#334155}p{color:#64748b}</style></head><body><h2>Preparando documento…</h2><p>O orçamento está sendo montado.</p></body></html>');
    w.document.close();
    try {

    const logoSvg="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 900 173\"><path fill=\"#fff\" fill-rule=\"evenodd\" d=\"M 28,126 L 32,130 L 45,130 L 51,125 L 52,120 L 49,117 L 35,117 L 30,120 Z M 45,75 L 49,78 L 69,78 L 75,74 L 76,67 L 74,65 L 51,65 L 46,69 Z M 7,72 L 8,76 L 11,78 L 24,78 L 30,73 L 31,69 L 28,65 L 13,65 L 9,68 Z M 874,43 L 861,39 L 833,39 L 820,42 L 812,46 L 800,56 L 791,70 L 787,85 L 788,105 L 793,116 L 799,123 L 806,127 L 822,131 L 846,130 L 857,127 L 867,122 L 879,111 L 888,94 L 891,73 L 889,62 L 885,54 Z M 862,71 L 862,86 L 858,94 L 851,101 L 844,104 L 828,105 L 821,103 L 816,98 L 816,81 L 820,74 L 830,66 L 837,64 L 851,64 L 858,67 Z M 615,39 L 592,130 L 620,131 L 622,129 L 637,65 L 642,63 L 658,63 L 664,65 L 665,74 L 651,126 L 651,131 L 678,131 L 682,121 L 695,69 L 695,58 L 691,49 L 684,42 L 675,39 Z M 400,44 L 384,39 L 357,39 L 344,42 L 330,50 L 318,64 L 311,83 L 311,102 L 317,117 L 323,123 L 332,128 L 348,131 L 374,129 L 381,127 L 396,118 L 408,103 L 414,85 L 413,63 L 407,51 Z M 381,66 L 386,72 L 386,84 L 382,94 L 376,100 L 371,103 L 362,105 L 351,105 L 341,100 L 338,91 L 339,84 L 344,74 L 350,68 L 361,64 L 374,64 Z M 317,39 L 264,39 L 253,41 L 236,49 L 223,63 L 217,75 L 214,87 L 214,101 L 218,114 L 225,123 L 236,129 L 263,130 L 268,132 L 266,136 L 259,140 L 243,140 L 238,164 L 264,164 L 280,156 L 289,147 L 294,138 L 310,72 L 282,72 L 275,102 L 273,105 L 252,105 L 245,102 L 241,96 L 241,88 L 244,79 L 252,69 L 263,64 L 312,63 L 318,41 Z M 606,39 L 600,38 L 577,40 L 555,128 L 556,131 L 583,131 L 585,129 Z M 514,48 L 489,32 L 487,33 L 485,39 L 449,40 L 441,42 L 434,46 L 427,54 L 422,67 L 422,75 L 426,85 L 432,91 L 441,95 L 468,96 L 471,99 L 471,102 L 467,106 L 417,106 L 414,108 L 409,130 L 471,131 L 482,128 L 489,124 L 495,117 L 500,102 L 500,92 L 496,80 L 484,73 L 455,72 L 452,69 L 452,66 L 457,62 L 480,62 L 482,66 L 484,66 L 514,50 Z M 716,9 L 706,46 L 687,131 L 716,130 L 731,65 L 733,63 L 754,63 L 759,68 L 744,130 L 772,131 L 774,129 L 789,66 L 788,55 L 784,48 L 776,41 L 770,39 L 740,39 L 738,37 L 744,9 Z M 585,9 L 580,29 L 609,29 L 614,9 Z M 528,9 L 505,101 L 505,111 L 510,122 L 519,129 L 525,131 L 548,131 L 550,127 L 554,106 L 538,106 L 534,102 L 541,70 L 544,65 L 564,65 L 571,40 L 550,38 L 550,33 L 556,9 Z M 19,18 L 23,22 L 43,22 L 50,17 L 51,13 L 48,9 L 25,9 L 21,12 Z M 229,9 L 73,9 L 67,15 L 67,19 L 69,21 L 107,22 L 110,25 L 109,32 L 102,37 L 17,37 L 12,42 L 12,47 L 16,50 L 108,50 L 109,56 L 107,63 L 105,65 L 93,65 L 87,70 L 88,77 L 101,78 L 103,80 L 101,87 L 99,89 L 32,89 L 28,93 L 27,99 L 31,102 L 94,102 L 97,106 L 95,113 L 92,116 L 67,117 L 64,119 L 62,127 L 65,130 L 118,131 L 125,102 L 128,97 L 178,97 L 179,101 L 172,130 L 198,131 L 200,130 Z M 141,38 L 143,36 L 193,36 L 194,40 L 187,68 L 185,70 L 135,70 L 134,65 Z\"/></svg>";
    const logoSvgBlue=logoSvg.replace(/#fff/g,"#0879bd");
    const logoHeader='<div class="brand"><div class="logo">'+logoSvgBlue+'</div><div class="brand-caption">Levando qualidade, trazendo fidelidade.</div></div>';
    const operationDays=(cost.operation_days||[]).map((day,index)=>{
      const date=day.date?dateBR(day.date):"Data a definir";
      const time=day.time?" · "+escapeHtml(day.time):"";
      const activity=escapeHtml(day.activity||"Atividade não definida");
      const detail=day.activity_detail?" — "+escapeHtml(day.activity_detail):"";
      const linked=(day.trip_numbers||[]).map(Number);
      const linkedInfo=linked.map(n=>{const part=items.filter(it=>Number(it.trip_number)===n);const qty=part.reduce((sum,it)=>sum+number(it.quantity),0);const vol=part.reduce((sum,it)=>sum+number(it.total_volume_m3??(number(it.quantity)*number(it.unit_volume_m3))),0);return 'Viagem '+n+': '+qty+' item(ns) · '+vol.toFixed(3)+' m³';}).join(' | ');
      const tripLine=linkedInfo?'<div><b>Cubagem vinculada:</b> '+escapeHtml(linkedInfo)+'</div>':"";
      const notes=internal&&day.notes?'<div class="day-notes">'+escapeHtml(day.notes)+'</div>':"";
      return '<li><b>Dia '+(index+1)+' · '+date+time+'</b><div>'+activity+detail+'</div>'+tripLine+notes+'</li>';
    }).join("");
    const schedule=operationDays?'<section><h3>Programação da operação</h3><ol class="schedule">'+operationDays+'</ol></section>':"";
    const tripSummary=Array.from(new Set(items.map(i=>Math.max(1,number(i.trip_number)||1)))).sort((a,b)=>a-b).map(n=>{
      const part=items.filter(i=>Math.max(1,number(i.trip_number)||1)===n);
      const qty=part.reduce((s,i)=>s+number(i.quantity),0);
      const vol=part.reduce((s,i)=>s+number(i.total_volume_m3??(number(i.quantity)*number(i.unit_volume_m3))),0);
      return '<li><b>Viagem '+n+':</b> '+qty.toLocaleString("pt-BR")+' item(ns) · '+vol.toFixed(3)+' m³</li>';
    }).join("");
    const itemRows=items.map(i=>'<tr><td>'+Math.max(1,number(i.trip_number)||1)+'</td><td>'+escapeHtml(i.category||"Diversos")+'</td><td>'+escapeHtml(i.description||"")+'</td><td class="qty">'+number(i.quantity).toLocaleString("pt-BR")+'</td></tr>').join("");
    const itemTable='<table class="items-table"><thead><tr><th>Viagem</th><th>Categoria</th><th>Descrição do item</th><th>Qtd.</th></tr></thead><tbody>'+itemRows+'</tbody></table>';
    const packagingRows=(cost.packaging||[]).filter(x=>number(x.quantity)>0).map(x=>'<tr><td>'+escapeHtml(x.name)+'</td><td>'+number(x.quantity)+' '+(/kg/i.test(x.unit)?"kg":/m/i.test(x.unit)?"m":"un.")+'</td><td>'+money(x.unit_price)+'</td><td>'+money(x.total)+'</td></tr>').join("");
    const paymentRows=(cost.payment_options||[]).filter(p=>internal||/^(À vista|Débito|Crédito à vista|3x|6x|12x)/.test(p.method)).map(p=>'<tr><td>'+escapeHtml(p.method)+'</td><td>'+money(p.total)+'</td><td>'+escapeHtml(p.installment||"")+'</td></tr>').join("");
    const paymentPrint=paymentRows?'<section><h3>Formas de pagamento</h3><table><thead><tr><th>Modalidade</th><th>Total</th><th>Parcelamento</th></tr></thead><tbody>'+paymentRows+'</tbody></table></section>':"";
    const estimates=cost.operational_estimates||{};
    const estimatePrint='<section><h3>Referências operacionais</h3><div class="compact-grid"><p><b>Ajudantes (M5):</b> '+number(estimates.move_helpers).toFixed(3)+'</p><p><b>Organizers (M2):</b> '+number(estimates.organizers).toFixed(3)+'</p><p><b>Embalagem de caixas:</b> '+number(estimates.utensil_packing_days).toFixed(3)+' dia(s)</p><p><b>Embalagem de móveis:</b> '+number(estimates.furniture_packing_days).toFixed(3)+' dia(s)</p><p><b>Caixas:</b> '+number(estimates.boxes)+'</p><p><b>Volume de referência:</b> '+number(estimates.i1_volume_m3).toFixed(3)+' m³</p></div></section>';
    const route=cost.route_stops||{};
    const addressList=(arr,fallback)=>{
      const valid=(Array.isArray(arr)?arr:[]).map(stop=>[stop.street,stop.number,stop.complement,stop.neighborhood,stop.city,stop.state].filter(Boolean).join(", ")).filter(Boolean);
      if(!valid.length&&fallback)valid.push(fallback);
      return valid.length?'<ol class="route-list">'+valid.map((address,i)=>'<li><b>'+(i+1)+'.</b> '+escapeHtml(address)+'</li>').join("")+'</ol>':"<p>Não informado</p>";
    };
    const routePrint='<section><h3>Endereços</h3><div class="route-columns"><div><b>Origem</b>'+addressList(route.origins,q.origin_address||q.origin_city||"")+'</div><div><b>Destino</b>'+addressList(route.destinations,q.destination_address||q.destination_city||"")+'</div></div></section>';
    const accessPrint='<section><h3>Acesso e equipe</h3><div class="compact-grid"><p><b>Andar na origem:</b> '+number(access.origin_floor)+'º · <b>Elevador:</b> '+(access.origin_elevator?"Sim":"Não")+'</p><p><b>Andar no destino:</b> '+number(access.destination_floor)+'º · <b>Elevador:</b> '+(access.destination_elevator?"Sim":"Não")+'</p><p><b>Ajudantes:</b> '+number(cost.helpers)+' · <b>Organizers:</b> '+number(cost.organizers)+'</p><p><b>Mantas:</b> '+number(cost.mantas_quantity)+'</p></div></section>';
    const notes=internal&&q.notes?'<section><h3>Observações internas</h3><p>'+escapeHtml(q.notes)+'</p></section>':"";
    const totalBeforeTax=number(cost.subtotal_before_tax??cost.subtotal??q.total_amount);
    const taxAmount=cost.tax_amount!==undefined?number(cost.tax_amount):0;
    const operatingCost=number(cost.truck_fuel)+number(cost.car_fuel)+number(cost.tolls)+number(cost.labor)+number(cost.meals)+number(cost.freight)+number(cost.other)+number(cost.mount_cost)+number(cost.packaging_total);
    const finance='<section><h3>Resumo financeiro</h3><table class="finance-table"><tbody><tr><th>Custos e despesas operacionais</th><td>'+money(operatingCost)+'</td></tr><tr><th>Lucro</th><td>'+money(cost.profit_value??cost.profit)+'</td></tr><tr><th>Base antes do imposto</th><td>'+money(totalBeforeTax)+'</td></tr><tr><th>Imposto (7,5%)</th><td>'+money(taxAmount)+'</td></tr></tbody></table><div class="grand-total"><span>VALOR TOTAL DO ORÇAMENTO</span><strong>'+money(q.total_amount)+'</strong></div></section>';
    const operationalFinance='<section><h3>Composição dos custos</h3><div class="compact-grid"><p><b>Combustível:</b> '+money(q.fuel_estimate)+'</p><p><b>Equipe (ajudantes e organizers):</b> '+money(cost.labor)+'</p><p><b>Alimentação:</b> '+money(cost.meals)+'</p><p><b>Pedágios:</b> '+money(cost.tolls)+'</p><p><b>Frete:</b> '+money(cost.freight)+'</p><p><b>Outros custos:</b> '+money(cost.other)+'</p><p><b>Montagem:</b> '+money(cost.mount_cost)+'</p><p><b>Materiais de embalagem:</b> '+money(cost.packaging_total)+'</p></div></section>';
    const header='<header class="document-header"><div class="brand-wrap">'+logoHeader+'</div><div class="doc-title"><h1>'+(internal?"FICHA INTERNA DA MUDANÇA":"ORÇAMENTO RESIDENCIAL")+'</h1><p><b>Orçamento nº:</b> '+escapeHtml(q.quote_number)+'</p><p><b>Cliente:</b> '+escapeHtml(q.clients?.name||"")+'</p><p><b>Data prevista:</b> '+dateBR(q.planned_date)+'</p></div></header>';

    let pages="";
    if(internal){
      pages='<main class="internal-page finance-page">'+header+routePrint+schedule+accessPrint+finance+operationalFinance+notes+'<footer class="document-footer"><span>Mudanças e Transportes Agostinho — Levando qualidade, trazendo fidelidade.</span><b>Página 1 de 2</b></footer></main><main class="internal-page items-page"><div class="items-heading"><div class="items-brand">'+logoHeader+'</div><div><h1>RELAÇÃO DE ITENS PARA SEPARAÇÃO</h1><p>Orçamento nº '+escapeHtml(q.quote_number)+' · '+escapeHtml(q.clients?.name||"")+'</p><p>Data prevista: '+dateBR(q.planned_date)+'</p></div></div><div class="items-summary"><b>Volume total:</b> '+number(q.estimated_volume_m3).toFixed(3)+' m³ <span>·</span> <b>Resumo por viagem:</b><ul>'+tripSummary+'</ul></div>'+itemTable+'<footer class="document-footer"><span>Mudanças e Transportes Agostinho — Levando qualidade, trazendo fidelidade.</span><b>Página 2 de 2</b></footer></main>';
    }else{
      const dateIssued=dateBR(q.created_at||new Date().toISOString());
      const moveType=escapeHtml(q.move_type||"Mudança");
      const formatStop=stop=>[stop.street,stop.number,stop.complement,stop.neighborhood,stop.city,stop.state].filter(Boolean).join(", ");
      const origins=(Array.isArray(route.origins)&&route.origins.length?route.origins:[{street:q.origin_address||"",city:q.origin_city||""}]).filter(x=>formatStop(x));
      const destinations=(Array.isArray(route.destinations)&&route.destinations.length?route.destinations:[{street:q.destination_address||"",city:q.destination_city||""}]).filter(x=>formatStop(x));
      const accessLabel=(floor,elevator)=>((number(floor)>0?number(floor)+"º andar":"Térreo")+" · "+(elevator?"Elevador":"Sem elevador"));
      const originCards=origins.map((stop,index)=>{
        const tripItems=items.filter(item=>Math.max(1,number(item.trip_number)||1)===index+1);
        const itemList=tripItems.length?tripItems.map(item=>'<li>'+number(item.quantity).toLocaleString("pt-BR")+' × '+escapeHtml(item.description||item.category||"Item")+'</li>').join(""):'<li>Itens conforme inventário informado.</li>';
        return '<article class="origin-card"><h4>Origem '+(index+1)+'</h4><p class="origin-address">'+escapeHtml(formatStop(stop))+'</p><p class="origin-access"><b>Acesso:</b> '+accessLabel(access.origin_floor,access.origin_elevator!==false)+'</p><ul>'+itemList+'</ul></article>';
      }).join("");
      const destinationList=destinations.map((stop,index)=>'<p><b>Destino '+(index+1)+':</b> '+escapeHtml(formatStop(stop))+' <span class="muted">· '+accessLabel(access.destination_floor,access.destination_elevator!==false)+'</span></p>').join("");
      const dayCards=(cost.operation_days||[]).map((day,index)=>{
        const linked=(day.trip_numbers||[]).map(Number);
        const linkedInfo=linked.map(n=>{const part=items.filter(it=>Number(it.trip_number)===n);const qty=part.reduce((sum,it)=>sum+number(it.quantity),0);const vol=part.reduce((sum,it)=>sum+number(it.total_volume_m3??(number(it.quantity)*number(it.unit_volume_m3))),0);return 'Viagem '+n+': '+qty+' item(ns) · '+vol.toFixed(3)+' m³';}).join(' | ');
        return '<li><b>Dia '+(index+1)+' — '+dateBR(day.date||q.planned_date)+'</b>: '+escapeHtml(day.activity||"Atividade a definir")+(day.activity_detail?' — '+escapeHtml(day.activity_detail):"")+(day.time?' · '+escapeHtml(day.time):"")+(linkedInfo?' <br><b>Viagens e cubagem:</b> '+escapeHtml(linkedInfo):"")+'</li>';
      }).join("");
      const scheduleSection='<section class="proposal-section"><h2>CRONOGRAMA, MATERIAIS E ESCOPO</h2><div class="scope-grid"><div class="scope-block"><b>Cronograma da operação</b><ol>'+ (dayCards||'<li>Data prevista: '+dateBR(q.planned_date)+'</li>') +'</ol></div><div class="scope-block"><b>Encaixotamento completo</b><p>Encaixotamento dos pertences conforme o escopo e as informações fornecidas pelo cliente.</p></div><div class="scope-block"><b>Embalagem dos móveis e eletrodomésticos</b><p>Proteção dos bens com materiais adequados para manuseio e transporte.</p></div><div class="scope-block"><b>Acessos e salvaguarda patrimonial</b><p>Execução considerando os acessos informados, com cuidado no manuseio, proteção e transporte dos bens.</p></div></div></section>';
      const paymentNames=(cost.payment_options||[]).filter(p=>/^(À vista|Débito|Crédito à vista|3x|6x|12x)/i.test(p.method||"")).map(p=>escapeHtml(String(p.method||"").replace(/\s*\([^)]*\)/g,"")));
      const paymentText=paymentNames.length?[...new Set(paymentNames)].join(" · "):"Condições conforme combinado com o cliente.";
      const clientHeader='<header class="proposal-header"><div class="proposal-brand">'+logoHeader+'<div class="company-name">Mudanças e Transportes Agostinho</div></div><div class="proposal-title"><h1>PROPOSTA DE MUDANÇA</h1><p>'+origins.length+' origem(ns) · '+destinations.length+' destino(s)</p></div></header>';
      const clientDetails='<section class="proposal-top"><div class="proposal-panel"><h2>DADOS DO CLIENTE E PREVISÃO</h2><p><b>Cliente:</b> '+escapeHtml(q.clients?.name||"")+'</p><p><b>Data de emissão:</b> '+dateIssued+'</p><p><b>Datas previstas:</b> '+dateBR(q.planned_date)+'</p><p><b>Modalidade:</b> '+moveType+'</p></div><div class="proposal-panel"><h2>LOGÍSTICA DA ROTA E ACESSOS</h2>'+origins.map((stop,index)=>'<p><b>Origem '+(index+1)+':</b> '+escapeHtml(formatStop(stop))+'</p>').join("")+destinationList+'</div></section>';
      const inventorySection='<section class="proposal-section"><h2>INVENTÁRIO DE ITENS POR ORIGEM</h2><div class="origin-grid">'+(originCards||'<p>Itens e endereços não informados.</p>')+'</div></section>';
      const investmentSection='<section class="proposal-section"><h2>INVESTIMENTO E CONDIÇÕES DE PAGAMENTO</h2><div class="investment-box"><div class="investment-description"><b>Descrição completa do serviço</b><p>'+moveType+' com coleta em '+origins.length+' origem(ns) e entrega em '+destinations.length+' destino(s), incluindo os serviços e atividades descritos nesta proposta.</p><p><b>Formas de pagamento:</b> '+paymentText+'</p></div><div class="investment-total"><span>INVESTIMENTO TOTAL</span><strong>'+money(q.total_amount)+'</strong></div></div></section>';
      const signature='<div class="proposal-signature">Atenciosamente,<br><b>Nilson Sérgio Santos Farias</b><br><span>Mudanças e Transportes Agostinho</span></div>';
      const proposalFooter='<footer class="proposal-footer"><span>Mudanças e Transportes Agostinho — Levando qualidade, trazendo fidelidade.</span><span>Proposta de serviço</span></footer>';
      pages='<main class="client-page proposal-page">'+clientHeader+clientDetails+inventorySection+scheduleSection+investmentSection+signature+proposalFooter+'</main>';
    }

    const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+(internal?"Ficha interna":"Orçamento")+' #'+escapeHtml(q.quote_number)+'</title><style>'+String.raw`*{box-sizing:border-box}
body{font:10px Arial,sans-serif;color:#435466;margin:0;padding:0;line-height:1.3;background:#fff}
.document-header{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:0 0 8px;margin:0 0 9px;border-bottom:2px solid #8eb6ca}
.brand-wrap{flex:0 0 36%;min-width:155px}.brand{display:flex;flex-direction:column;align-items:flex-start;gap:3px;background:transparent;color:#477d99;padding:0}
.logo{width:170px;max-width:100%;display:flex;align-items:center}.logo svg{display:block;width:100%;height:auto}.brand-caption{font-size:7.5px;color:#7b8b98;margin-left:4px}
.doc-title{text-align:right;flex:1}.doc-title h1,.items-heading h1{font-size:15px;line-height:1.15;letter-spacing:.25px;color:#477d99;margin:0 0 4px}.doc-title p,.items-heading p{margin:2px 0;color:#586879;font-size:9px}
h3{font-size:10px;margin:8px 0 5px;padding-bottom:3px;color:#527f96;border-bottom:1px solid #dce6eb;text-transform:uppercase;letter-spacing:.2px}
p{margin:3px 0}section{margin:7px 0;break-inside:avoid}
table{width:100%;border-collapse:separate;border-spacing:0;margin:5px 0 7px;table-layout:auto;overflow:hidden;border:1px solid #dce5ea;border-radius:6px}
thead{display:table-header-group}tr{break-inside:avoid}
td,th{padding:4px 6px;border:0;border-bottom:1px solid #e4ebef;text-align:left;vertical-align:top}
th{background:#eaf2f6;color:#48697d;font-weight:700}tbody tr:last-child td{border-bottom:0}
.finance-table th{width:68%;background:#f3f7f9;color:#435466}.finance-table td{text-align:right;font-weight:700}
.grand-total{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#edf4f7;color:#385d72;border:1px solid #d5e4eb;padding:8px 12px;border-radius:9px;margin:8px 0}
.grand-total span{font-size:9px;letter-spacing:.35px;font-weight:700}.grand-total strong{font-size:18px;color:#315f78}
.compact-grid{display:grid;grid-template-columns:1fr 1fr;gap:1px 12px}.compact-grid p{margin:2px 0}
.route-columns{display:grid;grid-template-columns:1fr 1fr;gap:14px}.route-columns>div{min-width:0}.route-columns>div>b{display:block;background:#edf3f6;color:#52778c;padding:4px 7px;margin-bottom:4px;border-radius:5px}
.route-list,.schedule{margin:3px 0;padding-left:17px}.route-list li,.schedule li{margin:2px 0;break-inside:avoid}.day-notes{color:#71808d;font-size:8.5px;margin-top:1px}
.items-page{break-before:page;page-break-before:always}.items-heading{display:flex;align-items:center;gap:16px;padding-bottom:8px;border-bottom:2px solid #8eb6ca;margin-bottom:10px}
.items-brand{flex:0 0 34%}.items-brand .brand{max-width:170px}.items-heading>div:last-child{flex:1}
.items-summary{padding:7px 10px;background:#f1f6f8;border:1px solid #dce8ed;border-left:3px solid #8eb6ca;border-radius:7px;margin:7px 0 9px}
.items-summary span{padding:0 5px;color:#9aa8b2}.items-summary ul{margin:3px 0 0;padding-left:16px}
.items-table th{background:#eaf2f6;color:#48697d}.items-table .qty{text-align:center;font-weight:700;width:55px}
.items-table td{padding:4px 6px}.items-table tr:nth-child(even){background:#f8fafb}
.internal-page,.client-page{position:relative;padding:9mm 11mm 15mm;background:#fff;min-height:297mm}
.document-footer{position:absolute;left:11mm;right:11mm;bottom:6mm;border-top:1px solid #e0e8ec;padding-top:5px;display:flex;justify-content:space-between;gap:8px;color:#87939c;font-size:7px}
.proposal-page{display:flex;flex-direction:column;gap:7px;padding:10mm 12mm 9mm!important;color:#334054;font:9px/1.3 Arial,sans-serif}
:root{--cor-azul-empresa:#0075cd}
.proposal-header{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:14px;padding-bottom:7px;border-bottom:2px solid var(--cor-azul-empresa)}
.proposal-brand .brand{background:transparent;padding:0;color:var(--cor-azul-empresa)}.proposal-brand .logo{width:165px}.company-name{font-size:9px;font-weight:bold;color:var(--cor-azul-empresa)}.proposal-title{text-align:right}.proposal-title h1{margin:0 0 4px;color:var(--cor-azul-empresa);font-size:17px}.proposal-title p{margin:0;color:#52778c;font-weight:bold}
.proposal-top{display:grid;grid-template-columns:1fr 1.2fr;gap:8px}.proposal-panel{border:1px solid #dfe7ee;min-width:0;padding:0 7px 6px}.proposal-panel h2{margin:0 -7px 6px;padding:5px 7px;background:var(--cor-azul-empresa);color:#fff;font-size:9px}.proposal-panel p{margin:3px 0;overflow-wrap:anywhere}
.proposal-section{margin:0!important;break-inside:avoid}.proposal-section h2{margin:0 0 5px;padding-bottom:3px;border-bottom:1px solid #dfe7ee;color:var(--cor-azul-empresa);font-size:10px;letter-spacing:.2px}
.origin-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:6px}.origin-card{border:1px solid #dfe7ee;min-width:0;break-inside:avoid}.origin-card h4{margin:0;padding:4px 6px;background:var(--cor-azul-empresa);color:white;font-size:9px}.origin-address,.origin-access{margin:4px 6px;color:#64748b;font-size:8px;overflow-wrap:anywhere}.origin-card ul{margin:3px 0 5px;padding-left:20px}.origin-card li{margin:1px 0;overflow-wrap:anywhere}.muted{color:#64748b}
.scope-grid{display:grid;grid-template-columns:1fr 1fr;gap:5px 10px}.scope-block{break-inside:avoid}.scope-block p{margin:2px 0}.scope-block ol{margin:3px 0;padding-left:17px}.scope-block li{margin:2px 0}
.investment-box{border:1px solid #dfe7ee}.investment-description{padding:6px 8px}.investment-description p{margin:3px 0}.investment-total{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 9px;background:#f0f9ff;border-top:1px solid #c7e5f7;color:#315f78}.investment-total span{font-weight:bold;font-size:8px}.investment-total strong{font-size:17px;color:var(--cor-azul-empresa)}
.proposal-signature{margin-top:1px;line-height:1.4}.proposal-signature b{color:#26364b}.proposal-signature span{color:#64748b}.proposal-footer{margin-top:auto;padding-top:5px;border-top:1px solid #dfe7ee;display:flex;justify-content:space-between;gap:8px;color:#64748b;font-size:7px}
@page{size:A4;margin:0}
@media print{body{font-size:8.5px;line-height:1.18}.internal-page,.client-page{height:297mm;min-height:297mm;max-height:297mm;padding:8mm 10mm 13mm;overflow:hidden;break-after:page;page-break-after:always}.internal-page:last-child,.client-page:last-child{break-after:auto;page-break-after:auto}.document-header{padding-bottom:6px;margin-bottom:6px}.logo{width:145px}.doc-title h1,.items-heading h1{font-size:13px}h3{font-size:9px;margin:6px 0 3px;padding-bottom:2px}section{margin:5px 0}table{margin:3px 0 5px}td,th{padding:3px 4px;font-size:8px}.grand-total{padding:6px 9px;margin:5px 0}.grand-total strong{font-size:15px}.route-list li,.schedule li{margin:1px 0}.items-heading{padding-bottom:5px;margin-bottom:6px}.items-summary{padding:5px 7px;margin:5px 0 6px}.items-table td{padding:2.5px 4px;font-size:7.5px}.document-footer{bottom:5mm}}
@media screen{body{padding:18px;background:#eef2f6}.internal-page,.client-page{max-width:210mm;margin:0 auto 18px;box-shadow:0 3px 18px #17294312}.internal-page{min-height:297mm}.items-page{break-before:page}}`+'</style></head><body>'+pages+'</body></html>';
    // Registra o evento antes de escrever o documento para não perder o carregamento.
      let printPrepared=false;
      const prepareAndPrint=()=>{
        if(printPrepared||w.closed)return;
        printPrepared=true;
        try {
          w.document.querySelectorAll(".internal-page,.client-page").forEach(page=>{
            const available=page.clientHeight-18;
            const content=page.scrollHeight;
            if(available>0&&content>available){
              const scale=Math.max(0.72,available/content);
              page.style.zoom=String(scale);
            }
          });
          w.focus();
          w.setTimeout(()=>w.print(),700);
        } catch(error) {
          console.error("Falha ao preparar impressão:",error);
          message(document.getElementById("quotesMessage"),"O documento abriu, mas não foi possível iniciar a impressão. Use Ctrl+P na janela do orçamento.","error");
        }
      };
      w.addEventListener("load",prepareAndPrint,{once:true});
      // Alguns navegadores não disparam load de forma consistente em documentos escritos via document.write.
      w.setTimeout(prepareAndPrint,1400);
      w.document.open();
      w.document.write(html);
      w.document.close();
    } catch(error) {
      console.error("Erro ao montar PDF do orçamento:",error);
      const detail=String(error?.message||error||"Erro desconhecido");
      try {
        w.document.open();
        w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Erro ao gerar documento</title><style>body{font:15px Arial;padding:32px;color:#334155}h1{color:#b42318}pre{white-space:pre-wrap;background:#f5f5f5;padding:14px;border-radius:8px}</style></head><body><h1>Não foi possível gerar o orçamento</h1><p>O sistema encontrou um erro ao montar os dados do documento:</p><pre>'+escapeHtml(detail)+'</pre><p>Feche esta aba, atualize o sistema e tente novamente. Se persistir, envie esta mensagem ao suporte.</p></body></html>');
        w.document.close();
      } catch(_) {}
      message(document.getElementById("quotesMessage"),"Falha ao montar o PDF: "+detail,"error");
    }
  }
  document.getElementById("quotesTableBody").addEventListener("click",event=>{
    const editId=event.target.dataset.editQuote;
    if(editId){const q=quotesCache.find(x=>x.id===editId);if(q)editQuoteForm(q);return;}
    const printId=event.target.dataset.printQuote;
    const internalId=event.target.dataset.printInternal;
    const scheduleId=event.target.dataset.scheduleQuote;
    const deleteId=event.target.dataset.deleteQuote;
    if(printId){const q=quotesCache.find(x=>x.id===printId);if(q)printQuote(q,false);}
    if(internalId){const q=quotesCache.find(x=>x.id===internalId);if(q)printQuote(q,true);}
    if(deleteId){const q=quotesCache.find(x=>x.id===deleteId);if(q&&window.confirm("Excluir o orçamento #"+q.quote_number+" de "+(q.clients?.name||"cliente")+"? Os itens e o histórico vinculado serão removidos; os agendamentos serão mantidos.")){(async()=>{const msg=document.getElementById("quotesMessage");try{message(msg,"Excluindo orçamento e vínculos...");const history=await client.from("activity_history").delete().eq("quote_id",deleteId);if(history.error)throw history.error;const moves=await client.from("moves").update({quote_id:null,updated_at:new Date().toISOString()}).eq("quote_id",deleteId);if(moves.error)throw moves.error;const items=await client.from("quote_items").delete().eq("quote_id",deleteId);if(items.error)throw items.error;const quote=await client.from("quotes").delete().eq("id",deleteId);if(quote.error)throw quote.error;await logActivity("Orçamento excluído",{numero:q.quote_number,cliente:q.clients?.name||""},{client_id:q.client_id});message(msg,"Orçamento #"+q.quote_number+" excluído com sucesso.","success");await loadQuotes();await loadMoves();}catch(err){message(msg,"Erro ao excluir orçamento: "+(err.message||err.details||err.code||"falha desconhecida"),"error");}})().catch(err=>message(document.getElementById("quotesMessage"),"Falha ao excluir: "+(err.message||"erro inesperado"),"error"));}}
    if(scheduleId){document.getElementById("moveQuote").value=scheduleId;document.getElementById("page-carga").scrollIntoView({behavior:"smooth"});showPage("carga");document.getElementById("moveForm").scrollIntoView({behavior:"smooth"});}
  });
  document.getElementById("calcTransport").addEventListener("input",updateCalc);
  document.getElementById("calcPacking").addEventListener("input",updateCalc);
  document.getElementById("calcExtra").addEventListener("input",updateCalc);
  document.getElementById("calcDiscount").addEventListener("input",updateCalc);
  function updateCalc(){const total=Math.max(0,number(document.getElementById("calcTransport").value)+number(document.getElementById("calcPacking").value)+number(document.getElementById("calcExtra").value)-number(document.getElementById("calcDiscount").value));document.getElementById("calcTotal").textContent=money(total);return total;}
  document.getElementById("calcClear").addEventListener("click",()=>{["calcTransport","calcPacking","calcExtra","calcDiscount"].forEach(id=>document.getElementById(id).value=0);updateCalc();});
  document.getElementById("calcUseQuote").addEventListener("click",()=>{if(!quotesCache.length)return message(document.getElementById("calcMessage"),"Crie um orçamento primeiro para usar esse valor.","error");const value=updateCalc();message(document.getElementById("calcMessage"),"Total calculado: "+money(value)+". Abra um novo orçamento e informe esse valor no campo total.","success");});
  function renderLoadPlanning(){
    const capacity=Math.max(0,number(document.getElementById("truckCapacity").value));
    document.getElementById("loadTableBody").innerHTML=quotesCache.length?quotesCache.map(q=>{const pct=capacity>0?number(q.estimated_volume_m3)/capacity*100:0;return '<tr><td>#'+q.quote_number+'</td><td>'+escapeHtml(q.clients?.name||"—")+'</td><td>'+number(q.estimated_volume_m3).toFixed(3)+' m³</td><td>'+capacity.toFixed(1)+' m³</td><td>'+(capacity?pct.toFixed(1)+"%":"Informe a capacidade")+'</td></tr>';}).join(""):'<tr><td colspan="5" class="empty-cell">Nenhum orçamento disponível.</td></tr>';
  }
  document.getElementById("truckCapacity").addEventListener("input",renderLoadPlanning);
  document.getElementById("truckType").addEventListener("change",()=>{const v=document.getElementById("truckType").value;if(v!=="custom")document.getElementById("truckCapacity").value=v;renderLoadPlanning();});
  async function loadMoves(){
    const {data,error}=await client.from("moves").select("id,quote_id,status,scheduled_start,truck_label,helper_count,operational_notes,quotes(quote_number,clients(name))").order("scheduled_start",{ascending:true});
    if(error){message(document.getElementById("moveMessage"),"Não foi possível consultar a agenda.","error");return;}
    movesCache=data||[];
    document.getElementById("movesTableBody").innerHTML=movesCache.length?movesCache.map(m=>'<tr><td>'+ (m.scheduled_start?new Date(m.scheduled_start).toLocaleString("pt-BR"):"—")+'</td><td>#'+(m.quotes?.quote_number||"—")+' '+escapeHtml(m.quotes?.clients?.name||"")+'</td><td>'+escapeHtml(m.truck_label||"—")+'</td><td>'+(m.helper_count??"—")+'</td><td><select data-move-status="'+m.id+'">'+["scheduled","confirmed","in_progress","completed","cancelled"].map(s=>'<option value="'+s+'" '+(m.status===s?"selected":"")+'>'+({scheduled:"Agendado",confirmed:"Confirmado",in_progress:"Em andamento",completed:"Concluído",cancelled:"Cancelado"}[s])+'</option>').join("")+'</select></td><td><span class="status-pill">'+(m.status==="completed"?"Concluído":"Operação")+'</span></td></tr>').join(""):'<tr><td colspan="6" class="empty-cell">Nenhuma mudança agendada.</td></tr>';
  }
  document.getElementById("moveForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const quoteId=document.getElementById("moveQuote").value;
    const scheduled=document.getElementById("moveDate").value;
    if(!quoteId||!scheduled)return message(document.getElementById("moveMessage"),"Selecione um orçamento e a data da mudança.","error");
    const payload={quote_id:quoteId,scheduled_start:new Date(scheduled).toISOString(),truck_label:document.getElementById("moveTruck").value.trim()||null,helper_count:document.getElementById("moveHelpers").value===""?null:Number(document.getElementById("moveHelpers").value),operational_notes:document.getElementById("moveNotes").value.trim()||null,created_by:currentUser.id};
    const {data,error}=await client.from("moves").insert(payload).select("id").single();
    if(error)return message(document.getElementById("moveMessage"),"Não foi possível agendar. Talvez já exista uma operação para este orçamento.","error");
    await logActivity("Mudança agendada",{data:payload.scheduled_start},{quote_id:quoteId,move_id:data.id});
    message(document.getElementById("moveMessage"),"Mudança agendada.","success");event.target.reset();await loadMoves();
  });
  document.getElementById("movesTableBody").addEventListener("change",async event=>{
    const id=event.target.dataset.moveStatus;if(!id)return;
    const {error}=await client.from("moves").update({status:event.target.value,updated_at:new Date().toISOString()}).eq("id",id);
    if(error){message(document.getElementById("moveMessage"),"Não foi possível atualizar o serviço.","error");return;}
    await logActivity("Status da mudança alterado",{status:event.target.value},{move_id:id});await loadMoves();
  });
  const settingsKey="agostinho-system-settings-v1";
  function loadSettings(){try{const s=JSON.parse(localStorage.getItem(settingsKey)||"{}");for(const [key,id] of Object.entries({company:"settingCompany",phone:"settingPhone",email:"settingEmail",slogan:"settingSlogan",footer:"settingFooter"}))if(s[key]!==undefined)document.getElementById(id).value=s[key];}catch(_){}}
  document.getElementById("settingsForm").addEventListener("submit",event=>{
    event.preventDefault();
    const s={company:document.getElementById("settingCompany").value.trim(),phone:document.getElementById("settingPhone").value.trim(),email:document.getElementById("settingEmail").value.trim(),slogan:document.getElementById("settingSlogan").value.trim(),footer:document.getElementById("settingFooter").value.trim()};
    localStorage.setItem(settingsKey,JSON.stringify(s));message(document.getElementById("settingsMessage"),"Preferências salvas neste navegador.","success");
  });
  document.getElementById("signOutSettings").addEventListener("click",()=>logoutButton.click());
  document.getElementById("quoteSearch").value="";
  loadSettings();
  const originalShowPage=showPage;
  // Os módulos só consultam o banco após autenticação válida.
  const moduleNav=document.querySelectorAll('.nav-link[data-page]');
  moduleNav.forEach(link=>link.addEventListener("click",()=>{if(link.dataset.page==="orcamentos"){loadClients().then(loadQuotes);}if(link.dataset.page==="carga"){loadClients().then(loadQuotes).then(loadMoves);}}));
  const previousSetSignedIn=setSignedIn;


  async function loadDashboard(){
    if(!currentUser)return;
    const [c,q,m,approved,activity]=await Promise.all([
      client.from("clients").select("id",{count:"exact",head:true}),
      client.from("quotes").select("id",{count:"exact",head:true}),
      client.from("moves").select("id",{count:"exact",head:true}),
      client.from("quotes").select("id",{count:"exact",head:true}).eq("status","approved"),
      client.from("activity_history").select("action,details,created_at").order("created_at",{ascending:false}).limit(6)
    ]);
    document.getElementById("dashClients").textContent=c.count??"—";
    document.getElementById("dashQuotes").textContent=q.count??"—";
    document.getElementById("dashMoves").textContent=m.count??"—";
    document.getElementById("dashApproved").textContent=approved.count??"—";
    const host=document.getElementById("dashboardActivity");
    if(activity.error){host.innerHTML='<p class="empty-cell">Histórico indisponível.</p>';return;}
    host.innerHTML=activity.data?.length?activity.data.map(x=>'<div class="activity-row"><strong>'+escapeHtml(x.action)+'</strong><small>'+new Date(x.created_at).toLocaleString("pt-BR")+'</small></div>').join(""):'<p class="empty-cell">Nenhuma atividade registrada ainda.</p>';
  }
  const now = new Date();
  document.getElementById("todayLabel").textContent = new Intl.DateTimeFormat("pt-BR", { weekday:"long", day:"2-digit", month:"long" }).format(now);
  document.getElementById("yearLabel").textContent = now.getFullYear();

  if (!client) {
    message(loginMessage, "A conexão com o Supabase não foi carregada. Atualize a página.", "error");
    return;
  }
  client.auth.getSession().then(async ({ data, error }) => {
    if (error || !data.session?.user) return setSignedIn(null);
    try { await verifyMembership(data.session.user); }
    catch (_) { await client.auth.signOut(); setSignedIn(null); }
  });
  client.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") setSignedIn(null);
  });
})();
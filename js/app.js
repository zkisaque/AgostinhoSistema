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
      if (!item || !window.confirm('Excluir o cadastro de "' + item.name + '"?')) return;
      const { error } = await client.from("clients").delete().eq("id", deleteId);
      if (error) return message(clientsMessage, "Não foi possível excluir. Verifique se há orçamentos vinculados.", "error");
      await logActivity("Cliente excluído",{}, {client_id:deleteId});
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
  let quotesCache = [];
  let movesCache = [];
  const money = value => new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value)||0);
  const number = value => Number(value)||0;
  const dateBR = value => value ? new Intl.DateTimeFormat("pt-BR").format(new Date(value+"T12:00:00")) : "—";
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
  // Catálogo ampliado de cubagem: valores indicativos em m³ por unidade.
  // Ajustar conforme medidas reais, desmontagem e embalagem.
  const itemCatalog={
    "Quarto":[
      ["Cama box casal",1.15],["Cama de solteiro",0.75],["Cama casal desmontada",0.8],["Cama queen",1.9],["Cama king",2.2],["Cama beliche",2.1],["Cama infantil",0.4],["Berço com colchão",0.6],["Colchão casal",0.8],["Colchão solteiro",0.5],["Colchão queen/king",1.0],["Guarda-roupa 2 portas desmontado",1.2],["Guarda-roupa 3 portas desmontado",1.5],["Guarda-roupa 4 portas",2.2],["Guarda-roupa 6 portas",3.0],["Guarda-roupa montado",2.4],["Cômoda",0.55],["Criado-mudo",0.18],["Penteadeira",0.7],["Cabeceira de cama",0.35],["Sapateira",0.45],["Baú de quarto",0.4],["Cabideiro",0.3],["Mancebo",0.15],["Poltrona de quarto",0.5]
    ],
    "Sala":[
      ["Sofá 2 lugares",1.0],["Sofá 3 lugares",1.5],["Sofá 4 lugares",2.0],["Sofá retrátil/reclinável",2.2],["Sofá de canto",2.2],["Poltrona simples",0.5],["Poltrona estofada",0.7],["Puff/banqueta",0.1],["Rack para TV",0.65],["Painel de TV",0.45],["Mesa de centro",0.3],["Mesa lateral/de canto",0.1],["Aparador",0.6],["Estante alta",0.6],["Estante baixa",0.3],["Cristaleira",0.8],["Buffet grande",1.2],["Buffet pequeno",0.6],["Bar pequeno",0.6],["Bar grande",1.0],["Baú",0.4],["Tapete grande",0.3],["Tapete pequeno",0.1],["Espelho grande",0.2],["Quadro grande",0.2],["Quadro médio",0.1],["Luminária de piso",0.2],["Relógio de pé",0.6],["Biombo",0.4],["Mesa console",0.5]
    ],
    "Cozinha":[
      ["Mesa de jantar",1.0],["Mesa de cozinha",0.3],["Cadeira de jantar",0.2],["Cadeira com braço",0.3],["Banqueta",0.1],["Balcão",0.5],["Armário de cozinha",1.4],["Armário paneleiro",1.1],["Armário de parede",0.2],["Cristaleira/buffet",0.8],["Carrinho de chá",0.1],["Fruteira",0.15],["Adega pequena",0.25],["Lixeira grande",0.1],["Mesa dobrável",0.25],["Banco de cozinha",0.2]
    ],
    "Eletrodomésticos":[
      ["Geladeira pequena",1.0],["Geladeira duplex",1.3],["Geladeira grande",1.5],["Freezer horizontal",0.8],["Freezer vertical",1.0],["Fogão 4 bocas",0.3],["Fogão 6 bocas",0.6],["Cooktop",0.15],["Forno elétrico",0.2],["Micro-ondas",0.1],["Lava-louças",0.5],["Máquina de lavar",0.6],["Máquina lava e seca",0.7],["Secadora",0.5],["Tanquinho",0.4],["Ar-condicionado",0.3],["Aquecedor",0.2],["Ventilador",0.1],["Aspirador de pó",0.2],["Purificador de água",0.15],["Bebedouro",0.25],["Exaustor/coifa",0.2],["Máquina de costura",0.3],["Tábua de passar",0.1],["Enceradeira",0.1],["Churrasqueira elétrica",0.25]
    ],
    "Escritório":[
      ["Mesa de escritório",0.65],["Escrivaninha pequena",0.6],["Escrivaninha grande",1.0],["Cadeira de escritório",0.3],["Arquivo",0.5],["Arquivo de aço",0.6],["Gaveteiro",0.25],["Armário de escritório",0.8],["Estante de aço",1.0],["Bancada",0.3],["Computador desktop",0.12],["Monitor",0.08],["Impressora pequena",0.15],["Impressora grande",0.3],["Copiadora",0.5],["Scanner",0.12],["Nobreak",0.1],["Telefone/fax",0.1],["Fragmentadora de papel",0.15],["Mapoteca",0.5]
    ],
    "Diversos":[
      ["Caixa pequena",0.05],["Caixa média",0.08],["Caixa grande",0.12],["Caixa plástica",0.08],["Caixa de livros",0.06],["Caixa de louças/frágeis",0.1],["Caixa de mudança reforçada",0.15],["Mala pequena",0.08],["Mala grande",0.15],["Bicicleta",0.45],["Bicicleta infantil",0.25],["Patinete",0.12],["Esteira ergométrica",0.8],["Bicicleta ergométrica",0.6],["Aparelho de ginástica",0.9],["Piano vertical",2.5],["Piano de cauda",3.3],["Órgão musical",0.8],["Banco de piano",0.2],["Instrumento musical em estojo",0.15],["TV até 32 polegadas",0.06],["TV 40 a 43 polegadas",0.1],["TV 50 a 55 polegadas",0.18],["TV 60 a 65 polegadas",0.27],["TV 70 a 75 polegadas",0.45],["TV 85 polegadas",0.64],["Aparelho de som",0.3],["Caixa de som",0.12],["Videogame",0.08],["Lâmpada/abajur",0.1],["Planta pequena",0.08],["Planta grande/vaso",0.3],["Escada doméstica",0.15],["Carrinho de bebê",0.3],["Cadeira infantil",0.2],["Cofre",0.5],["Máquina de costura portátil",0.1],["Tanquinho/centrífuga",0.4],["Churrasqueira",0.35],["Mesa de área externa",0.5],["Cadeira de área externa",0.2],["Conjunto varanda (mesa e cadeiras)",0.9],["Mangueira enrolada",0.05],["Ferramentas em caixa",0.15],["Armário de ferramentas",0.7],["Balcão expositor",0.8],["Banco comprido",0.3],["Espelho de corpo inteiro",0.2]
    ]
  };
  const customCatalogKey="agostinho-custom-items-v1";
  let customItemCatalog={};
  try{customItemCatalog=JSON.parse(localStorage.getItem(customCatalogKey)||"{}")||{};}catch(_){customItemCatalog={};}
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
  function paymentCalculations(base){
    const rate=id=>Math.max(0,number(document.getElementById(id).value));
    const cash=base*(1+rate("rateCash")/100), debit=base*(1+rate("rateDebit")/100), credit=base*(1+rate("rateCredit")/100), card=base*(1+rate("rateCardGeneral")/100);
    const three=base*(1+rate("rate3x")/100), sixFree=base*(1+rate("rate6xFree")/100), six=sixFree*(1+rate("rate6xExtra")/100), twelve=six*(1+rate("rate12xExtra")/100);
    const rows=[["À vista",cash,"Pagamento único"],["Débito",debit,"Pagamento único"],["Crédito à vista",credit,"Pagamento único"],["Cartão — taxa geral",card,"Conforme operadora"],["3x sem juros",three,"3 × "+money(three/3)],["6x sem juros",sixFree,"6 × "+money(sixFree/6)],["6x",six,"6 × "+money(six/6)],["12x",twelve,"12 × "+money(twelve/12)]];
    const body=document.getElementById("paymentOptionsBody"); if(body)body.innerHTML=rows.map(r=>'<tr><td>'+r[0]+'</td><td><strong>'+money(r[1])+'</strong></td><td>'+r[2]+'</td></tr>').join("");
    return {rates:{cash:rate("rateCash"),debit:rate("rateDebit"),credit:rate("rateCredit"),card_general:rate("rateCardGeneral"),three_installments:rate("rate3x"),six_no_interest:rate("rate6xFree"),six_extra:rate("rate6xExtra"),twelve_extra:rate("rate12xExtra")},options:rows.map(r=>({method:r[0],total:Number(r[1].toFixed(2)),installment:r[2]}))};
  }
  function quoteCostCalculation(){
    const distance=number(document.getElementById("quoteDistance").value), efficiency=Math.max(.1,number(document.getElementById("fuelEfficiency").value)), fuelPrice=number(document.getElementById("fuelPrice").value), fuel=distance/efficiency*fuelPrice;
    const helpers=number(document.getElementById("helperCountQuote").value), dailyRate=number(document.getElementById("helperRateQuote").value), organizers=number(document.getElementById("organizerCountQuote").value), organizerRate=number(document.getElementById("organizerRateQuote").value), labor=helpers*dailyRate+organizers*organizerRate;
    const access={origin_floor:number(document.getElementById("originFloor").value),origin_elevator:document.getElementById("originElevator").value==="yes",destination_floor:number(document.getElementById("destinationFloor").value),destination_elevator:document.getElementById("destinationElevator").value==="yes"};
    const meals=number(document.getElementById("driverMealCost").value), tolls=number(document.getElementById("tollCost").value), freight=number(document.getElementById("freightCost").value), materials=0;
    const packagingNames=["Stretch","Plástico-bolha","Caixas","Papel-manilha","Fitas"];
    const packaging=packagingNames.map((name,i)=>{const quantity=number(document.getElementById("packQty"+(i<4?i:i+1)).value),price=number(document.getElementById("packPrice"+(i<4?i:i+1)).value);return {name,unit:i===0?(document.getElementById("packUnit0").value==="kg"?"kg":"unidade"):i===3?"kg":i===4?"m":"unidade",quantity,unit_price:price,total:quantity*price};});
    extraPackagingNames.forEach((name,i)=>{const quantity=number(document.getElementById("extraPackQty"+i).value),price=number(document.getElementById("extraPackPrice"+i).value);packaging.push({name,unit:"unidade",quantity,unit_price:price,total:quantity*price});});
    const mantasUsed=document.getElementById("packUse4").value==="yes", packagingTotal=packaging.reduce((sum,item)=>sum+item.total,0), other=number(document.getElementById("otherCost").value);
    const operationalEstimates=calculateOperationalEstimates();
    const subtotal=fuel+labor+meals+tolls+freight+materials+packagingTotal+other, profit=number(document.getElementById("profitValue").value), total=subtotal+profit, payments=paymentCalculations(total);
    document.getElementById("packingTotal").textContent="Total de embalagens: "+money(packagingTotal);
    document.getElementById("fuelEstimate").textContent="Combustível estimado: "+money(fuel)+" ("+(distance/efficiency).toFixed(1)+" litros)";
    const set=(id,value)=>document.getElementById(id).textContent=money(value);
    set("sumFuel",fuel);set("sumHelpers",labor);set("sumMeals",meals);set("sumTolls",tolls);set("sumFreight",freight);set("sumMaterials",materials+packagingTotal);set("sumOther",other);set("sumSubtotal",subtotal);set("sumProfit",profit);
    document.getElementById("quoteAmount").value=total.toFixed(2);document.getElementById("quoteAmountDisplay").textContent=money(total);
    return {distance_km:distance,fuel_estimate:fuel,payments,cost_breakdown:{vehicle:document.getElementById("fuelVehicle").value,access,fuel_efficiency_km_l:efficiency,fuel_price_per_l:fuelPrice,fuel_liters:distance/efficiency,helpers,helper_daily_rate:dailyRate,organizers,organizer_daily_rate:organizerRate,driver_meal:meals,labor,meals,tolls,freight,materials,packaging,mantas_used:mantasUsed,packaging_total:packagingTotal,operational_estimates:operationalEstimates,other,subtotal,profit_value:profit,profit,total,payment_rates:payments.rates,payment_options:payments.options}};
  }
  const crewByFloorAndDistance=[
    [2,2,3,3,4,4,4],[2,2,3,3,4,4,4],[2,3,4,4,5,6,6],[2,4,4,5,6,6,6],[3,4,4,5,6,6,6],
    [4,5,5,6,7,7,8],[4,5,6,7,8,8,8],[4,6,7,8,9,9,10],[5,7,8,9,10,10,11],[6,8,9,10,12,12,12]
  ];
  const distanceSteps=[5,10,15,20,25,30,40];
  function calculateOperationalEstimates(){
    const familyMembers=number(document.getElementById("packingFamilyMembers").value);
    const enteredBoxes=number(document.getElementById("packingBoxCount").value);
    const boxesInCatalog=quoteItemsDraft.filter(item=>/caixa|\bcx\b/i.test(item.description)).reduce((sum,item)=>sum+number(item.quantity),0);
    const boxes=enteredBoxes>0?enteredBoxes:(boxesInCatalog>0?boxesInCatalog:familyMembers*40);
    const totalItemsVolume=quoteItemsDraft.reduce((sum,item)=>sum+number(item.quantity)*number(item.unit_volume_m3),0);
    const furnitureVolume=quoteItemsDraft.filter(item=>!/caixa|\bcx\b/i.test(item.description)).reduce((sum,item)=>sum+number(item.quantity)*number(item.unit_volume_m3),0);
    const distance=number(document.getElementById("carryDistance").value)||5;
    const distanceIndex=Math.max(0,distanceSteps.indexOf(distance));
    const reference=document.getElementById("crewReferenceType").value;
    let moveHelpers=0, moveNote="";
    if(reference==="apto_elevador"){
      moveHelpers=[2,3,4,4,5,6,6][distanceIndex];
      moveNote="Tabela: apartamento para apartamento com elevador.";
    }else if(reference==="casa_terrea"){
      moveHelpers=[2,2,2,2,3,4,4][distanceIndex];
      moveNote="Tabela: casa para casa sem escadas externas.";
    }else{
      const floors=Math.min(10,Math.max(1,number(document.getElementById("originFloor").value)+number(document.getElementById("destinationFloor").value)));
      moveHelpers=crewByFloorAndDistance[floors-1][distanceIndex];
      moveNote="Tabela por soma dos andares ("+floors+") e distância de carregamento.";
    }
    const utensilHelpers=boxes>0?Math.ceil((boxes/3.33)/9):0;
    const furnitureHelpers=totalItemsVolume>0?Math.ceil((totalItemsVolume/1.25)/9):0;
    // Fórmulas da planilha: I1 = cubagem sem caixas; M10:M16 = materiais.
    const materials={
      mantas:furnitureVolume*2,
      bubble:furnitureVolume*10+(((40/100)*boxes)*2.5),
      stretchKg:furnitureVolume*0.3,
      tape:furnitureVolume*100+(boxes*10),
      cardboard:furnitureVolume*4,
      boxes,
      manilhaKg:((40/100)*boxes)*0.25
    };
    document.getElementById("estimateMoveHelpers").textContent=moveHelpers+" ajudante(s)";
    document.getElementById("estimateMoveHelpersNote").textContent=moveNote;
    document.getElementById("estimateUtensilHelpers").textContent=utensilHelpers+" ajudante(s)";
    document.getElementById("estimateFurnitureHelpers").textContent=furnitureHelpers+" ajudante(s)";
    const fmt=(v,d=1)=>Number(v||0).toLocaleString("pt-BR",{minimumFractionDigits:0,maximumFractionDigits:d});
    document.getElementById("estimateMaterialsList").innerHTML=
      "<span><b>Plástico-bolha:</b> "+fmt(materials.bubble)+" (unid. de referência)</span>"+
      "<span><b>Stretch:</b> "+fmt(materials.stretchKg)+" kg</span>"+
      "<span><b>Fita adesiva:</b> "+fmt(materials.tape)+" m (estimados)</span>"+
      "<span><b>Papelão para móveis:</b> "+fmt(materials.cardboard)+" (unid. de referência)</span>"+
      "<span><b>Papel-manilha:</b> "+fmt(materials.manilhaKg)+" kg</span>"+
      "<span><b>Caixas:</b> "+fmt(materials.boxes,0)+"</span>"+
      "<span><b>Mantas:</b> "+fmt(materials.mantas)+" (referência; escolha Sim/Não manualmente)</span>";
    return {family_members:familyMembers,boxes,distance_m:distance,reference_type:reference,furniture_volume_m3:furnitureVolume,total_items_volume_m3:totalItemsVolume,move_helpers:moveHelpers,utensil_packing_helpers:utensilHelpers,furniture_packing_helpers:furnitureHelpers,materials};
  }
  ["packingFamilyMembers","packingBoxCount","carryDistance","crewReferenceType","originFloor","destinationFloor"].forEach(id=>document.getElementById(id).addEventListener("input",()=>{calculateOperationalEstimates();quoteCostCalculation();}));
  document.getElementById("crewReferenceType").addEventListener("change",()=>{calculateOperationalEstimates();quoteCostCalculation();});
  document.getElementById("applyMoveHelpers").addEventListener("click",()=>{
    const estimate=calculateOperationalEstimates();
    document.getElementById("helperCountQuote").value=estimate.move_helpers;
    quoteCostCalculation();
  });
  document.getElementById("applyMaterialEstimates").addEventListener("click",()=>{
    const estimate=calculateOperationalEstimates(), m=estimate.materials;
    document.getElementById("packUnit0").value="kg";
    document.getElementById("packQtyLabel0").firstChild.textContent="Quilos (kg)";
    document.getElementById("packPriceLabel0").firstChild.textContent="Preço por kg (R$)";
    document.getElementById("packQty0").step="0.1";
    document.getElementById("packQty0").value=m.stretchKg.toFixed(1);
    document.getElementById("packQty1").value=Math.ceil(m.bubble);
    document.getElementById("packQty2").value=Math.ceil(m.boxes);
    document.getElementById("packQty3").value=m.manilhaKg.toFixed(1);
    document.getElementById("packQtyLabel5").firstChild.textContent="Metros";
    document.getElementById("packPriceLabel5").firstChild.textContent="Preço por metro (R$)";
    document.getElementById("packQty5").value=Math.ceil(m.tape);
    document.getElementById("extraPackQty6").value=Math.ceil(m.cardboard);
    quoteCostCalculation();
    message(document.getElementById("quoteFormMessage"),"Quantidades sugeridas aplicadas. Revise cada material e escolha manualmente se vai utilizar mantas.","success");
  });
  function renderQuoteItems() {
    const body=document.getElementById("quoteItemsBody");
    if(!quoteItemsDraft.length) body.innerHTML='<tr><td colspan="5" class="empty-cell">Adicione os itens da mudança.</td></tr>';
    else body.innerHTML=quoteItemsDraft.map((it,i)=>'<tr><td><small>'+escapeHtml(it.category||"Diversos")+'</small><br>'+escapeHtml(it.description)+'</td><td>'+it.quantity+'</td><td>'+number(it.unit_volume_m3).toFixed(3)+'</td><td>'+(number(it.quantity)*number(it.unit_volume_m3)).toFixed(3)+'</td><td><button class="table-action danger" type="button" data-remove-item="'+i+'">Remover</button></td></tr>').join("");
    const total=quoteItemsDraft.reduce((sum,it)=>sum+number(it.quantity)*number(it.unit_volume_m3),0);
    document.getElementById("quoteVolumeTotal").innerHTML="<span>VOLUME TOTAL DA MUDANÇA</span><strong>"+total.toFixed(3).replace(".",",")+" m³</strong>";
    quoteCostCalculation();
  }
  const costInputs=["quoteDistance","fuelEfficiency","fuelPrice","helperCountQuote","helperRateQuote","organizerCountQuote","organizerRateQuote","driverMealCost","tollCost","freightCost","otherCost","profitValue",... [0,1,2,3,5].flatMap(i=>["packQty"+i,"packPrice"+i]),...["extraPackQty0","extraPackPrice0","extraPackQty1","extraPackPrice1","extraPackQty2","extraPackPrice2","extraPackQty3","extraPackPrice3","extraPackQty4","extraPackPrice4","extraPackQty5","extraPackPrice5","extraPackQty6","extraPackPrice6","extraPackQty7","extraPackPrice7","extraPackQty8","extraPackPrice8","extraPackQty9","extraPackPrice9","extraPackQty10","extraPackPrice10","extraPackQty11","extraPackPrice11","extraPackQty12","extraPackPrice12","extraPackQty13","extraPackPrice13","extraPackQty14","extraPackPrice14","extraPackQty15","extraPackPrice15","extraPackQty16","extraPackPrice16","extraPackQty17","extraPackPrice17","extraPackQty18","extraPackPrice18","extraPackQty19","extraPackPrice19"],...["rateCash","rateDebit","rateCredit","rateCardGeneral","rate3x","rate6xFree","rate6xExtra","rate12xExtra"]];
  costInputs.forEach(id=>document.getElementById(id).addEventListener("input",quoteCostCalculation));
  document.getElementById("packUnit0").addEventListener("change",()=>{const kg=document.getElementById("packUnit0").value==="kg";document.getElementById("packQtyLabel0").firstChild.textContent=kg?"Quilos (kg)":"Quantidade";document.getElementById("packPriceLabel0").firstChild.textContent=kg?"Preço por kg (R$)":"Preço por unidade (R$)";document.getElementById("packQty0").step=kg?"0.1":"1";quoteCostCalculation();});
  document.getElementById("fuelVehicle").addEventListener("change",()=>{
    const truck=document.getElementById("fuelVehicle").value==="truck";
    document.getElementById("fuelEfficiency").value=truck?"7.5":"8";
    document.getElementById("fuelPrice").value=truck?"6.80":"4.10";
    quoteCostCalculation();
  });
  function updateRouteLink(){
    const origin=[document.getElementById("quoteOrigin").value,document.getElementById("quoteOriginCity").value].filter(Boolean).join(", ");
    const destination=[document.getElementById("quoteDestination").value,document.getElementById("quoteDestinationCity").value].filter(Boolean).join(", ");
    const link=document.getElementById("openRouteMap");
    if(origin&&destination)link.href="https://www.google.com/maps/dir/?api=1&origin="+encodeURIComponent(origin)+"&destination="+encodeURIComponent(destination)+"&travelmode=driving";
    else link.href="https://www.google.com/maps";
  }
  ["quoteOrigin","quoteOriginCity","quoteDestination","quoteDestinationCity"].forEach(id=>document.getElementById(id).addEventListener("input",updateRouteLink));
  refreshItemPresets();
  function openQuoteForm() {
    document.getElementById("quoteForm").reset();
    document.getElementById("quoteId").value="";
    document.getElementById("quoteAmount").value="0";
    document.getElementById("quoteDistance").value="0";
    document.getElementById("fuelVehicle").value="truck";
    document.getElementById("fuelEfficiency").value="7.5";
    document.getElementById("fuelPrice").value="6.80";
    document.getElementById("originFloor").value="0";
    document.getElementById("originElevator").value="yes";
    document.getElementById("destinationFloor").value="0";
    document.getElementById("destinationElevator").value="yes";
    document.getElementById("helperCountQuote").value="0";
    document.getElementById("helperRateQuote").value="70";
    document.getElementById("organizerCountQuote").value="0";
    document.getElementById("organizerRateQuote").value="0";
    document.getElementById("packUnit0").value="unidade";
    document.getElementById("packQtyLabel0").firstChild.textContent="Quantidade";
    document.getElementById("packPriceLabel0").firstChild.textContent="Preço por unidade (R$)";
    document.getElementById("packQty0").step="1";
    document.getElementById("packQtyLabel5").firstChild.textContent="Quantidade";
    document.getElementById("packPriceLabel5").firstChild.textContent="Preço por unidade (R$)";
    document.getElementById("packUse4").value="no";
    document.getElementById("driverMealCost").value="30";
    document.getElementById("tollCost").value="0";
    document.getElementById("freightCost").value="0";
    document.getElementById("otherCost").value="0";
    document.getElementById("profitValue").value="0";
    document.getElementById("packingFamilyMembers").value="0";
    document.getElementById("packingBoxCount").value="0";
    document.getElementById("carryDistance").value="5";
    document.getElementById("crewReferenceType").value="floors";
    [0,1,2,3,5].forEach(i=>{document.getElementById("packQty"+i).value="0";document.getElementById("packPrice"+i).value="0";});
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
    refreshItemPresets();
    updateRouteLink();
    renderQuoteItems();
    message(document.getElementById("quoteFormMessage"),"");
    document.getElementById("quoteFormCard").hidden=false;
    refreshQuoteClientOptions();
    document.getElementById("quoteFormCard").scrollIntoView({behavior:"smooth"});
  }
  document.getElementById("newQuoteButton").addEventListener("click",openQuoteForm);
  document.getElementById("cancelQuoteButton").addEventListener("click",()=>document.getElementById("quoteFormCard").hidden=true);
  document.getElementById("addQuoteItem").addEventListener("click",()=>{
    const category=document.getElementById("itemCategory").value;
    const selected=document.getElementById("itemPreset").value;
    const selectedItem=selected!==""?catalogItemsFor(category)[Number(selected)]:null;
    const description=selectedItem?selectedItem[0]:"";
    const quantity=number(document.getElementById("itemQuantity").value);
    const volume=number(document.getElementById("itemVolume").value);
    if(!description||quantity<=0||volume<0) return message(document.getElementById("quoteFormMessage"),"Selecione um item cadastrado e informe quantidade e volume.","error");
    quoteItemsDraft.push({category,description,quantity,unit_volume_m3:volume});
    document.getElementById("itemPreset").value="";
    document.getElementById("itemVolume").value="0";
    renderQuoteItems();
  });
  document.getElementById("quoteItemsBody").addEventListener("click",event=>{
    const index=event.target.dataset.removeItem;
    if(index!==undefined){quoteItemsDraft.splice(Number(index),1);renderQuoteItems();}
  });
  async function loadQuotes() {
    if(!currentUser)return;
    const {data,error}=await client.from("quotes").select("id,quote_number,client_id,status,move_type,origin_address,origin_city,destination_address,destination_city,planned_date,estimated_volume_m3,total_amount,notes,distance_km,fuel_estimate,cost_breakdown,created_at,clients(name),quote_items(id,description,category,quantity,unit_volume_m3,total_volume_m3)").order("created_at",{ascending:false});
    if(error){message(document.getElementById("quotesMessage"),"Não foi possível carregar os orçamentos. Confira as permissões.","error");return;}
    quotesCache=data||[];
    const term=(document.getElementById("quoteSearch").value||"").trim().toLocaleLowerCase("pt-BR");
    const filtered=quotesCache.filter(q=>String(q.quote_number).includes(term)||(q.clients?.name||"").toLocaleLowerCase("pt-BR").includes(term));
    document.getElementById("quoteCount").textContent=quotesCache.length+" orçamento(s)";
    document.getElementById("quotesTableBody").innerHTML=filtered.length?filtered.map(q=>'<tr><td><strong>#'+q.quote_number+'</strong></td><td>'+escapeHtml(q.clients?.name||"—")+'</td><td>'+dateBR(q.planned_date)+'</td><td>'+number(q.estimated_volume_m3).toFixed(2)+' m³</td><td>'+money(q.total_amount)+'</td><td><select class="quote-status" data-status-id="'+q.id+'" aria-label="Status do orçamento">'+["draft","sent","approved","rejected","expired","cancelled"].map(s=>'<option value="'+s+'" '+(q.status===s?"selected":"")+'>'+quoteStatusLabel(s)+'</option>').join("")+'</select></td><td class="row-actions"><button class="table-action" data-print-quote="'+q.id+'">PDF cliente</button><button class="table-action" data-print-internal="'+q.id+'">PDF interno</button><button class="table-action" data-schedule-quote="'+q.id+'">Agendar</button><button class="table-action danger" data-delete-quote="'+q.id+'">Excluir</button></td></tr>').join(""):'<tr><td colspan="7" class="empty-cell">Nenhum orçamento cadastrado.</td></tr>';
    refreshQuoteClientOptions();
    renderLoadPlanning();
  }
  document.getElementById("quoteSearch").addEventListener("input",loadQuotes);
  document.getElementById("quoteForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const button=document.getElementById("saveQuoteButton");button.disabled=true;
    const clientId=document.getElementById("quoteClient").value;
    if(!clientId){button.disabled=false;return message(document.getElementById("quoteFormMessage"),"Selecione um cliente.","error");}
    const volume=quoteItemsDraft.reduce((s,it)=>s+number(it.quantity)*number(it.unit_volume_m3),0);
    const payload={client_id:clientId,status:"draft",move_type:document.getElementById("quoteType").value,origin_address:document.getElementById("quoteOrigin").value.trim()||null,origin_city:document.getElementById("quoteOriginCity").value.trim()||null,destination_address:document.getElementById("quoteDestination").value.trim()||null,destination_city:document.getElementById("quoteDestinationCity").value.trim()||null,planned_date:document.getElementById("quoteDate").value||null,total_amount:number(document.getElementById("quoteAmount").value),estimated_volume_m3:volume,distance_km:quoteCostCalculation().distance_km,fuel_estimate:quoteCostCalculation().fuel_estimate,cost_breakdown:quoteCostCalculation().cost_breakdown,notes:document.getElementById("quoteNotes").value.trim()||null,created_by:currentUser.id};
    try{
      const {data,error}=await client.from("quotes").insert(payload).select("id").single();
      if(error)throw error;
      if(quoteItemsDraft.length){
        const rows=quoteItemsDraft.map(it=>({quote_id:data.id,description:it.description,category:it.category,quantity:it.quantity,unit_volume_m3:it.unit_volume_m3}));
        const result=await client.from("quote_items").insert(rows);
        if(result.error)throw result.error;
      }
      await logActivity("Orçamento criado",{valor:payload.total_amount,volume_m3:volume},{client_id:clientId,quote_id:data.id});
      document.getElementById("quoteFormCard").hidden=true;
      message(document.getElementById("quotesMessage"),"Orçamento salvo com sucesso.","success");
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
    const w=window.open("","_blank","width=900,height=700");
    if(!w){message(document.getElementById("quotesMessage"),"Permita a abertura de janelas para gerar a impressão.","error");return;}
    const itemRows=items.map(i=>'<tr><td>'+escapeHtml(i.category||'')+' — '+escapeHtml(i.description)+'</td><td>'+i.quantity+'</td><td>'+number(i.unit_volume_m3).toFixed(3)+' m³</td><td>'+number(i.total_volume_m3).toFixed(3)+' m³</td></tr>').join("");
    const packagingRows=(cost.packaging||[]).filter(x=>number(x.quantity)>0).map(x=>'<tr><td>'+escapeHtml(x.name)+'</td><td>'+x.quantity+' '+(x.unit==='kg'?'kg':x.unit==='m'?'m':'un.')+'</td><td>'+money(x.unit_price)+'</td><td>'+money(x.total)+'</td></tr>').join("");
    const paymentRows=(cost.payment_options||[]).map(p=>"<tr><td>"+escapeHtml(p.method)+"</td><td>"+money(p.total)+"</td><td>"+escapeHtml(p.installment||"")+"</td></tr>").join("");
    const paymentPrint=paymentRows?("<h3>Formas de pagamento</h3><table><thead><tr><th>Modalidade</th><th>Total</th><th>Parcelamento</th></tr></thead><tbody>"+paymentRows+"</tbody></table>"):"";
    const estimates=cost.operational_estimates||{};
    const estimatePrint=internal?'<h3>Estimativas de equipe (referência)</h3><p><b>Equipe da mudança:</b> '+number(estimates.move_helpers)+' &nbsp; <b>Embalagem de utensílios:</b> '+number(estimates.utensil_packing_helpers)+' &nbsp; <b>Embalagem de móveis:</b> '+number(estimates.furniture_packing_helpers)+'</p><p><b>Caixas consideradas:</b> '+number(estimates.boxes)+' &nbsp; <b>Cubagem de móveis:</b> '+number(estimates.furniture_volume_m3).toFixed(2)+' m³</p>':'';
    const operational=internal?'<h2>Ficha interna da operação</h2><p><b>Mantas:</b> '+(cost.mantas_used?'Sim':'Não')+'</p><p><b>Andar na origem:</b> '+number(access.origin_floor)+'º &nbsp; <b>Elevador na origem:</b> '+(access.origin_elevator?'Sim':'Não')+'</p><p><b>Andar no destino:</b> '+number(access.destination_floor)+'º &nbsp; <b>Elevador no destino:</b> '+(access.destination_elevator?'Sim':'Não')+'</p><p><b>Quantidade de ajudantes:</b> '+number(cost.helpers)+'</p><p><b>Quantidade de organizers:</b> '+number(cost.organizers)+'</p>'+estimatePrint+'<h3>Materiais de embalagem</h3><table><thead><tr><th>Material</th><th>Quantidade</th><th>Preço unitário</th><th>Total</th></tr></thead><tbody>'+packagingRows+'</tbody></table><p><b>Alimentação motorista/equipe:</b> '+money(cost.driver_meal)+'</p><p><b>Pedágios:</b> '+money(cost.tolls)+' &nbsp; <b>Frete:</b> '+money(cost.freight)+' &nbsp; <b>Combustível:</b> '+money(q.fuel_estimate)+'</p><p><b>Custo operacional:</b> '+money(cost.subtotal)+' &nbsp; <b>Lucro:</b> '+money(cost.profit_value??cost.profit)+'</p>':''

    const title=internal?'Ficha interna da mudança #':'Orçamento #';
    const notes=internal?'<p><b>Observações internas:</b> '+escapeHtml(q.notes||"")+'</p>':'<p class="muted">'+escapeHtml(q.notes||"")+'</p>';
    w.document.write('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>'+title+q.quote_number+'</title><style>body{font:14px Arial;color:#172943;margin:40px}h1{color:#172943}table{width:100%;border-collapse:collapse;margin-top:24px}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}.total{font-size:22px;font-weight:bold;text-align:right;margin-top:30px}.muted{color:#667}</style><h1>AGOSTINHO TRANSPORTES</h1><p>Levando qualidade, trazendo fidelidade</p><hr><h2>'+title+q.quote_number+'</h2><p><b>Cliente:</b> '+escapeHtml(q.clients?.name||"")+'</p><p><b>Tipo:</b> '+escapeHtml(q.move_type||"")+' &nbsp; <b>Data prevista:</b> '+dateBR(q.planned_date)+'</p><p><b>Origem:</b> '+escapeHtml([q.origin_address,q.origin_city].filter(Boolean).join(" — "))+'</p><p><b>Destino:</b> '+escapeHtml([q.destination_address,q.destination_city].filter(Boolean).join(" — "))+'</p><table><thead><tr><th>Item</th><th>Qtd.</th><th>Volume unitário</th><th>Volume total</th></tr></thead><tbody>'+itemRows+'</tbody></table><div class="total">Total: '+money(q.total_amount)+'</div><p><b>Volume estimado:</b> '+number(q.estimated_volume_m3).toFixed(3)+' m³ &nbsp; <b>Distância:</b> '+number(q.distance_km).toFixed(1)+' km</p><p><b>Combustível estimado:</b> '+money(q.fuel_estimate)+'</p>'+paymentPrint+operational+notes+'<script>window.onload=()=>window.print()<\\/script></html>');
    w.document.close();
  }
  document.getElementById("quotesTableBody").addEventListener("click",event=>{
    const printId=event.target.dataset.printQuote;
    const internalId=event.target.dataset.printInternal;
    const scheduleId=event.target.dataset.scheduleQuote;
    const deleteId=event.target.dataset.deleteQuote;
    if(printId){const q=quotesCache.find(x=>x.id===printId);if(q)printQuote(q,false);}
    if(internalId){const q=quotesCache.find(x=>x.id===internalId);if(q)printQuote(q,true);}
    if(deleteId){const q=quotesCache.find(x=>x.id===deleteId);if(q&&window.confirm("Excluir o orçamento #"+q.quote_number+" de "+(q.clients?.name||"cliente")+"? Os itens da proposta também serão excluídos. A agenda da mudança será mantida, mas ficará sem vínculo com este orçamento.")){(async()=>{const {error}=await client.from("quotes").delete().eq("id",deleteId);if(error){message(document.getElementById("quotesMessage"),"Não foi possível excluir o orçamento. Verifique as permissões e tente novamente.","error");return;}await logActivity("Orçamento excluído",{numero:q.quote_number,cliente:q.clients?.name||""});message(document.getElementById("quotesMessage"),"Orçamento #"+q.quote_number+" excluído.","success");await loadQuotes();})().catch(()=>message(document.getElementById("quotesMessage"),"Falha ao excluir o orçamento.","error"));}}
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
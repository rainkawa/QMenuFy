(() => {
  "use strict";

  // v0.5.8 — Final Audit

  const KEY = "qmenufy-platform-demo-v1";
  const $ = (s, p = document) => p.querySelector(s);
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];

  const defaults = {
    restaurants: [
      {id:"r-001",name:"Bella Restaurant",email:"hello@bella.example",phone:"+383 49 000 001",address:"Prishtina",website:"",plan:"Professional",status:"active",createdAt:"2026-12-20"},
      {id:"r-002",name:"Urban Coffee",email:"contact@urban.example",phone:"",address:"",website:"",plan:"Standard",status:"active",createdAt:"2026-12-21"},
      {id:"r-003",name:"Green Garden",email:"info@green.example",phone:"",address:"",website:"",plan:"Standard",status:"inactive",createdAt:"2026-12-22"}
    ],
    plans: [
      {id:"standard",name:"Standard",price:29,description:"A simple digital menu for growing restaurants.",features:["Digital QR menu","Menu management","Multilingual descriptions","Mobile-friendly design"]},
      {id:"professional",name:"Professional",price:39,description:"More flexibility for restaurants that need more.",features:["Everything in Standard","Advanced menu options","Priority support","Professional package"]}
    ],
    settings:{name:"QMenuFy",email:"",currency:"EUR"}
  };

  let state = load();
  let editingId = null;
  let selectedRestaurantId = null;
  let toastTimer;

  function clone(value){return JSON.parse(JSON.stringify(value));}
  function load(){
    try{
      const saved=localStorage.getItem(KEY);
      if(!saved)return clone(defaults);
      const parsed=JSON.parse(saved);
      if(!parsed || !Array.isArray(parsed.restaurants) || !Array.isArray(parsed.plans) || !parsed.settings) return clone(defaults);
      if(!Array.isArray(parsed.activityLog))parsed.activityLog=[];
      return parsed;
    }catch{return clone(defaults);}
  }
  function save(){
    try{localStorage.setItem(KEY,JSON.stringify(state));return true;}
    catch{notify("Could not save. Browser storage may be unavailable.");return false;}
  }
  function escapeHTML(value){
    return String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  function validHttpUrl(value){
    if(!value)return "";
    try{
      const url=new URL(value);
      return url.protocol==="http:"||url.protocol==="https:"?url.href:"";
    }catch{return "";}
  }

  function exportBackup(){
    logActivity("JSON backup exported","Full platform backup downloaded.");
    if(!save())return;
    const payload={
      app:"QMenuFy",
      formatVersion:1,
      exportedAt:new Date().toISOString(),
      data:state
    };
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");
    link.href=url;
    link.download="qmenufy-backup-"+new Date().toISOString().slice(0,10)+".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    notify("JSON backup downloaded.");
  }


  function exportRestaurantsCSV(){
    logActivity("CSV exported","Filtered restaurant records exported.");
    if(!save())return;
    const search=$("#restaurantSearch").value.trim().toLowerCase();
    const filter=$("#restaurantFilter").value;
    const planFilter=$("#restaurantPlanFilter").value;
    const sort=$("#restaurantSort").value;

    const list=state.restaurants.filter(r=>
      [r.name,r.email,r.phone,r.address,r.website,r.menuUrl,r.notes]
        .join(" ").toLowerCase().includes(search) &&
      (filter==="all" || r.status===filter) &&
      (planFilter==="all" || r.plan===planFilter)
    ).sort((a,b)=>{
      if(sort==="name-asc")return (a.name||"").localeCompare(b.name||"");
      if(sort==="name-desc")return (b.name||"").localeCompare(a.name||"");
      if(sort==="oldest")return String(a.createdAt||"").localeCompare(String(b.createdAt||""));
      if(sort==="status")return String(a.status||"").localeCompare(String(b.status||"")) || (a.name||"").localeCompare(b.name||"");
      return String(b.createdAt||"").localeCompare(String(a.createdAt||""));
    });

    const headers=["ID","Restaurant","Email","Phone","Address","Website","QR Menu URL","Plan","Status","Created At","Updated At","Internal Note"];
    const fields=["id","name","email","phone","address","website","menuUrl","plan","status","createdAt","updatedAt","notes"];
    const quote=value=>'"'+String(value??"").replace(/"/g,'""')+'"';
    const rows=list.map(r=>fields.map(key=>quote(r[key])).join(","));
    const csv="\uFEFF"+[headers.map(quote).join(","),...rows].join("\r\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");
    link.href=url;
    link.download="qmenufy-restaurants-"+new Date().toISOString().slice(0,10)+".csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    notify("CSV exported: "+list.length+" restaurant records.");
  }

  function importBackupFile(file){
    if(!file)return;

    const MAX_BACKUP_SIZE=5*1024*1024;
    if(file.size>MAX_BACKUP_SIZE){
      notify("Backup is too large. Maximum file size is 5 MB.");
      return;
    }

    const reader=new FileReader();

    reader.onload=()=>{
      try{
        const payload=JSON.parse(String(reader.result||""));
        const incoming=payload?.data;
        const valid=incoming &&
          Array.isArray(incoming.restaurants) &&
          Array.isArray(incoming.plans) &&
          incoming.settings &&
          typeof incoming.settings==="object" &&
          (!incoming.activityLog || Array.isArray(incoming.activityLog));

        if(payload?.app!=="QMenuFy" || payload?.formatVersion!==1 || !valid){
          notify("Invalid QMenuFy backup file.");
          return;
        }

        const validPlans=incoming.plans.every(p=>
          p && typeof p==="object" &&
          typeof p.id==="string" && p.id.trim().length>0 && p.id.length<=120 &&
          typeof p.name==="string" && p.name.trim().length>0 && p.name.length<=80 &&
          Number.isFinite(Number(p.price)) &&
          Number(p.price)>=0 && Number(p.price)<=9999 &&
          typeof p.description==="string" &&
          Array.isArray(p.features) &&
          p.features.every(f=>typeof f==="string" && f.length<=200)
        );

        const planIds=incoming.plans.map(p=>p.id);
        const planNames=incoming.plans.map(p=>p.name.trim().toLowerCase());

        const validRestaurants=incoming.restaurants.every(r=>
          r && typeof r==="object" &&
          typeof r.id==="string" && r.id.trim().length>0 && r.id.length<=120 &&
          typeof r.name==="string" && r.name.trim().length>0 && r.name.length<=80 &&
          ["active","inactive"].includes(r.status) &&
          ["email","phone","address","website","menuUrl","notes","plan","createdAt","updatedAt"]
            .every(key=>r[key]===undefined || typeof r[key]==="string") &&
          (!r.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) &&
          (!r.website || Boolean(validHttpUrl(r.website))) &&
          (!r.menuUrl || Boolean(validHttpUrl(r.menuUrl))) &&
          (!r.notes || r.notes.length<=1000)
        );

        const restaurantIds=incoming.restaurants.map(r=>r.id);

        const settingsValid=
          typeof incoming.settings.name==="string" &&
          incoming.settings.name.trim().length>0 &&
          incoming.settings.name.length<=60 &&
          typeof incoming.settings.email==="string" &&
          (!incoming.settings.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(incoming.settings.email)) &&
          incoming.settings.currency==="EUR";

        const validActivity=(!incoming.activityLog || (
          incoming.activityLog.length<=300 &&
          incoming.activityLog.every(entry=>
            entry && typeof entry==="object" &&
            typeof entry.action==="string" &&
            typeof entry.createdAt==="string" &&
            !Number.isNaN(new Date(entry.createdAt).getTime()) &&
            (entry.id===undefined || typeof entry.id==="string") &&
            (entry.details===undefined || typeof entry.details==="string") &&
            (entry.restaurantId===undefined || typeof entry.restaurantId==="string")
          )
        ));

        if(
          !validRestaurants ||
          !validPlans ||
          new Set(restaurantIds).size!==restaurantIds.length ||
          new Set(planIds).size!==planIds.length ||
          new Set(planNames).size!==planNames.length ||
          !settingsValid ||
          !validActivity
        ){
          notify("Backup data is incomplete or invalid.");
          return;
        }

        if(!confirm("Import this backup? Current demo data will be replaced."))return;

        state={
          restaurants:incoming.restaurants.map(r=>({
            ...r,
            menuUrl:typeof r.menuUrl==="string"?r.menuUrl:"",
            notes:typeof r.notes==="string"?r.notes:""
          })),
          plans:incoming.plans,
          settings:{...incoming.settings},
          activityLog:Array.isArray(incoming.activityLog)?incoming.activityLog.slice(0,300).map((entry,index)=>({
            id:entry.id||"legacy-event-"+index,
            action:entry.action,
            details:entry.details||"",
            restaurantId:entry.restaurantId||"",
            createdAt:entry.createdAt
          })) : []
        };
        logActivity("JSON backup imported","Platform data restored from a backup file.");

        if(save()){
          selectedRestaurantId=null;
          renderAll();
          showView("overview");
          notify("Backup imported successfully.");
        }
      }catch{
        notify("Could not read this JSON backup.");
      }
    };

    reader.onerror=()=>notify("Could not read the selected file.");
    reader.readAsText(file);
  }

  function iconRefresh(){if(window.lucide)window.lucide.createIcons();}
  function notify(message){
    const toast=$("#toast");toast.textContent=message;toast.classList.add("show");
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),2600);
  }

  function logActivity(action,details="",restaurantId=""){
    if(!Array.isArray(state.activityLog))state.activityLog=[];
    state.activityLog.unshift({
      id:"log-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7),
      action:String(action),
      details:String(details),
      restaurantId:String(restaurantId||""),
      createdAt:new Date().toISOString()
    });
    state.activityLog=state.activityLog.slice(0,300);
  }

  function renderActivityLog(){
    const entries=Array.isArray(state.activityLog)?state.activityLog:[];
    $("#activityCount").textContent=entries.length;

    $("#activityTable").innerHTML=entries.map(entry=>`
      <tr>
        <td>${escapeHTML(new Date(entry.createdAt).toLocaleString())}</td>
        <td><strong>${escapeHTML(entry.action)}</strong></td>
        <td>${escapeHTML(entry.details||"—")}</td>
        <td><code>${escapeHTML(entry.id||"legacy-event")}</code></td>
        <td>${escapeHTML(entry.restaurantId||"—")}</td>
      </tr>
    `).join("");

    $("#activityEmpty").hidden=entries.length>0;
    $("#clearActivityLog").disabled=entries.length===0;
  }

  function id(){return "r-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,6);}

  function showView(name){
    const target=$("#view-"+name);if(!target)return;
    $$(".view").forEach(v=>v.classList.toggle("active",v===target));
    $$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
    $("#breadcrumb").textContent=({overview:"Overview",restaurants:"Restaurants","restaurant-detail":"Restaurant Details",activity:"Activity Log",plans:"Plans & Pricing",settings:"Platform Settings"})[name]||"Overview";
    $("#sidebar").classList.remove("open");
    $("#mobileToggle").setAttribute("aria-expanded","false");
    $("#mobileToggle").setAttribute("aria-label","Open menu");
    if(name==="restaurants")renderRestaurants();
    if(name==="restaurant-detail")renderRestaurantDetail();
    if(name==="activity")renderActivityLog();
    if(name==="plans")renderPlans();
    iconRefresh();
  }
  function statusPill(status){
    return `<span class="status-pill ${status==="active"?"active":"inactive"}">${status==="active"?"Active":"Inactive"}</span>`;
  }
  function restaurantCell(r){
    const initial=escapeHTML((r.name||"R").trim().charAt(0).toUpperCase());
    return `<div class="restaurant-cell"><span class="restaurant-symbol">${initial}</span><div><strong>${escapeHTML(r.name)}</strong><small>${escapeHTML(r.id)}</small></div></div>`;
  }
  function formatMoney(value){
    const currency=state.settings?.currency||"EUR";
    try{
      return new Intl.NumberFormat("en",{style:"currency",currency,maximumFractionDigits:0}).format(value);
    }catch{
      return "€"+Math.round(value);
    }
  }

  function formatRecordDate(value){
    if(!value)return "—";
    const date=new Date(value+"T00:00:00");
    if(Number.isNaN(date.getTime()))return escapeHTML(value);
    return new Intl.DateTimeFormat("en",{dateStyle:"medium"}).format(date);
  }

  function renderOverview(){
    const list=state.restaurants;
    const active=list.filter(r=>r.status==="active");
    const inactive=list.filter(r=>r.status!=="active");

    const planCounts=state.plans.map(plan=>({
      name:plan.name,
      count:list.filter(r=>r.plan===plan.name).length
    }));

    const activePlanValue=active.reduce((total,restaurant)=>{
      const plan=state.plans.find(p=>p.name===restaurant.plan);
      return total+(plan?Number(plan.price)||0:0);
    },0);

    $("#statRestaurants").textContent=list.length;
    $("#statActive").textContent=active.length;
    $("#statInactive").textContent=inactive.length;
    $("#statQR").textContent=list.filter(r=>validHttpUrl(r.menuUrl)).length;
    $("#statPlans").textContent=state.plans.length;
    $("#statPlanValue").textContent=formatMoney(activePlanValue);
    $("#restaurantCount").textContent=list.length;

    const total=Math.max(list.length,1);
    const activeWidth=active.length/total*100;
    const inactiveWidth=inactive.length/total*100;

    $("#statusBreakdown").innerHTML=`
      <div class="analytics-line">
        <div class="analytics-line-head"><span>Active</span><strong>${active.length}</strong></div>
        <div class="analytics-track"><span class="analytics-fill active-fill" style="width:${activeWidth}%"></span></div>
      </div>
      <div class="analytics-line">
        <div class="analytics-line-head"><span>Inactive</span><strong>${inactive.length}</strong></div>
        <div class="analytics-track"><span class="analytics-fill inactive-fill" style="width:${inactiveWidth}%"></span></div>
      </div>
      <div class="analytics-summary">
        <span>${list.length} total records</span>
        <span>${list.length?Math.round(active.length/list.length*100):0}% active</span>
      </div>
    `;

    $("#planBreakdown").innerHTML=planCounts.length
      ? planCounts.map(plan=>{
          const width=plan.count/total*100;
          return `
            <div class="analytics-line">
              <div class="analytics-line-head">
                <span>${escapeHTML(plan.name)}</span>
                <strong>${plan.count}</strong>
              </div>
              <div class="analytics-track">
                <span class="analytics-fill plan-fill" style="width:${width}%"></span>
              </div>
            </div>
          `;
        }).join("")
      : '<div class="empty">No plans configured.</div>';

    const recent=[...list].sort((a,b)=>
      String(b.createdAt||"").localeCompare(String(a.createdAt||""))
    ).slice(0,5);

    $("#recentRestaurants").innerHTML=recent.map(r=>`
      <tr>
        <td>${restaurantCell(r)}</td>
        <td>${escapeHTML(r.plan||"—")}</td>
        <td>${statusPill(r.status)}</td>
        <td>${formatRecordDate(r.createdAt)}</td>
      </tr>
    `).join("");

    $("#recentEmpty").hidden=recent.length>0;
  }

  function renderRestaurants(){
    const search=$("#restaurantSearch").value.trim().toLowerCase();
    const filter=$("#restaurantFilter").value;
    const planFilter=$("#restaurantPlanFilter").value;
    const sort=$("#restaurantSort").value;

    const list=state.restaurants
      .filter(r=>
        [r.name,r.email,r.phone,r.address,r.website,r.menuUrl,r.notes]
          .join(" ").toLowerCase().includes(search) &&
        (filter==="all" || r.status===filter) &&
        (planFilter==="all" || r.plan===planFilter)
      )
      .sort((a,b)=>{
        if(sort==="name-asc")
          return (a.name||"").localeCompare(b.name||"");
        if(sort==="name-desc")
          return (b.name||"").localeCompare(a.name||"");
        if(sort==="oldest")
          return String(a.createdAt||"").localeCompare(String(b.createdAt||""));
        if(sort==="status")
          return String(a.status||"").localeCompare(String(b.status||"")) ||
            (a.name||"").localeCompare(b.name||"");

        return String(b.createdAt||"").localeCompare(String(a.createdAt||""));
      });

    $("#restaurantTable").innerHTML=list.map(r=>`
      <tr>
        <td>${restaurantCell(r)}</td>
        <td>${escapeHTML(r.email||"—")}</td>
        <td>${escapeHTML(r.plan)}</td>
        <td>${statusPill(r.status)}</td>
        <td><div class="action-group">
          <button class="action-btn" data-open="${escapeHTML(r.id)}" title="View details"><i data-lucide="arrow-up-right"></i></button>
          <button class="action-btn" data-edit="${escapeHTML(r.id)}" title="Edit"><i data-lucide="pencil"></i></button>
          <button class="action-btn" data-toggle="${escapeHTML(r.id)}" title="Toggle status"><i data-lucide="${r.status==="active"?"pause":"play"}"></i></button>
          <button class="action-btn" data-delete="${escapeHTML(r.id)}" title="Delete"><i data-lucide="trash-2"></i></button>
        </div></td>
      </tr>`).join("");

    $("#restaurantEmpty").hidden=list.length>0;
    iconRefresh();
  }

  function renderRestaurantDetail(){
    const r=state.restaurants.find(item=>item.id===selectedRestaurantId);
    if(!r){showView("restaurants");return;}
    const set=(selector,value)=>{ $(selector).textContent=value||"—"; };
    set("#detailName",r.name);
    set("#detailTitle",r.name);
    set("#detailId",r.id);
    set("#detailAvatar",(r.name||"R").trim().charAt(0).toUpperCase());
    set("#detailEmail",r.email);
    set("#detailPhone",r.phone);
    set("#detailAddress",r.address);
    set("#detailWebsite",r.website);
    set("#detailMenuUrl",r.menuUrl);
    set("#detailUpdated",r.updatedAt ? new Date(r.updatedAt).toLocaleString() : "Not recorded");
    set("#detailNotes",r.notes);
    set("#detailPlan",r.plan);
    set("#detailStatusText",r.status==="active"?"Active":"Inactive");
    set("#detailCreated",r.createdAt||"Not recorded");
    $("#detailStatus").innerHTML=statusPill(r.status);
    $("#detailToggle").textContent=r.status==="active"?"Deactivate account":"Activate account";
    iconRefresh();
  }

  function openRestaurantDetail(restaurantId){
    const record=state.restaurants.find(r=>r.id===restaurantId);
    if(!record)return;
    selectedRestaurantId=record.id;
    showView("restaurant-detail");
  }

  function renderPlans(){
    if(!state.plans.length){
      $("#planGrid").innerHTML='<div class="empty plan-empty">No plans configured yet.</div>';
      return;
    }

    $("#planGrid").innerHTML=state.plans.map((p,i)=>`
      <article class="plan-card ${i===1?"featured":""}">
        <div class="plan-top"><h2>${escapeHTML(p.name)}</h2><span class="plan-tag">${i===1?"POPULAR":"PACKAGE"}</span></div>
        <div class="plan-price">€${Number(p.price).toFixed(0)}<small> / one-time</small></div>
        <p>${escapeHTML(p.description)}</p>
        <ul class="plan-features">${p.features.map(f=>`<li><i data-lucide="check-circle-2"></i>${escapeHTML(f)}</li>`).join("")}</ul>
        <button class="secondary-btn plan-edit" data-edit-plan="${escapeHTML(p.id)}"><i data-lucide="pencil"></i> Edit price</button>
      </article>`).join("");
    iconRefresh();
  }
  function renderSettings(){
    $("#settingName").value=state.settings.name||"";
    $("#settingEmail").value=state.settings.email||"";
    $("#settingCurrency").value=state.settings.currency||"EUR";
  }
  function renderAll(){
    renderOverview();renderRestaurants();renderPlans();renderSettings();renderActivityLog();
    $("#today").textContent=new Intl.DateTimeFormat("en",{dateStyle:"medium"}).format(new Date());
    iconRefresh();
  }
  function openModal(record=null){
    editingId=record?.id||null;
    $("#modalTitle").textContent=record?"Edit restaurant":"Add restaurant";
    $("#formName").value=record?.name||"";
    $("#formEmail").value=record?.email||"";
    $("#formPhone").value=record?.phone||"";
    $("#formAddress").value=record?.address||"";
    $("#formWebsite").value=record?.website||"";
    $("#formMenuUrl").value=record?.menuUrl||"";
    $("#formNotes").value=record?.notes||"";
    $("#formPlan").value=record?.plan||"Standard";
    $("#formStatus").value=record?.status||"active";
    $("#restaurantModal").hidden=false;
    document.body.classList.add("modal-open");
    $("#restaurantModal").setAttribute("aria-hidden","false");
    iconRefresh();
    $("#formName").focus();
  }
  function closeModal(){
    $("#restaurantModal").hidden=true;
    $("#restaurantModal").setAttribute("aria-hidden","true");
    document.body.classList.remove("modal-open");
    editingId=null;
  }
  function saveRestaurant(event){
    event.preventDefault();
    const name=$("#formName").value.trim();
    const websiteInput=$("#formWebsite").value.trim();
    const menuUrlInput=$("#formMenuUrl").value.trim();

    if(!name){
      notify("Restaurant name is required.");
      $("#formName").focus();
      return;
    }

    const website=validHttpUrl(websiteInput);
    const menuUrl=validHttpUrl(menuUrlInput);

    if(websiteInput&&!website){
      notify("Website must be a valid HTTP or HTTPS URL.");
      $("#formWebsite").focus();
      return;
    }

    if(menuUrlInput&&!menuUrl){
      notify("QR menu URL must be a valid HTTP or HTTPS URL.");
      $("#formMenuUrl").focus();
      return;
    }

    const previous=editingId?state.restaurants.find(r=>r.id===editingId):null;
    const record={
      ...previous,
      id:editingId||id(),
      name,
      email:$("#formEmail").value.trim(),
      phone:$("#formPhone").value.trim(),
      address:$("#formAddress").value.trim(),
      website,
      menuUrl,
      notes:$("#formNotes").value.trim(),
      plan:$("#formPlan").value,
      status:$("#formStatus").value,
      createdAt:previous?.createdAt||new Date().toISOString().slice(0,10),
      updatedAt:new Date().toISOString()
    };
    if(editingId){
      const index=state.restaurants.findIndex(r=>r.id===editingId);
      if(index!==-1)state.restaurants[index]=record;
    }else state.restaurants.push(record);
    const wasEditing=Boolean(editingId);
    logActivity(wasEditing?"Restaurant updated":"Restaurant created",record.name,record.id);
    if(save()){closeModal();renderAll();notify(wasEditing?"Restaurant updated.":"Restaurant added.");}
  }

  $$(".nav-item").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view)));
  $$("[data-go]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.go)));
  $("#mobileToggle").addEventListener("click",()=>{
    const isOpen=$("#sidebar").classList.toggle("open");
    $("#mobileToggle").setAttribute("aria-expanded",String(isOpen));
    $("#mobileToggle").setAttribute("aria-label",isOpen?"Close menu":"Open menu");
  });

  document.addEventListener("click",event=>{
    const sidebar=$("#sidebar");
    const toggle=$("#mobileToggle");
    if(
      sidebar.classList.contains("open") &&
      !sidebar.contains(event.target) &&
      !toggle.contains(event.target)
    ){
      sidebar.classList.remove("open");
      toggle.setAttribute("aria-expanded","false");
      toggle.setAttribute("aria-label","Open menu");
    }
  });
  $("#addRestaurant").addEventListener("click",()=>openModal());
  $("#closeModal").addEventListener("click",closeModal);
  $("#cancelModal").addEventListener("click",closeModal);
  $("#restaurantForm").addEventListener("submit",saveRestaurant);
  $("#restaurantModal").addEventListener("click",e=>{if(e.target===$("#restaurantModal"))closeModal();});
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){
      if(!$("#restaurantModal").hidden)closeModal();

      const sidebar=$("#sidebar");
      if(sidebar.classList.contains("open")){
        sidebar.classList.remove("open");
        $("#mobileToggle").setAttribute("aria-expanded","false");
        $("#mobileToggle").setAttribute("aria-label","Open menu");
      }
    }
  });
  $("#restaurantSearch").addEventListener("input",renderRestaurants);
  $("#restaurantFilter").addEventListener("change",renderRestaurants);
  $("#restaurantPlanFilter").addEventListener("change",renderRestaurants);
  $("#restaurantSort").addEventListener("change",renderRestaurants);

  $("#exportRestaurantsCSV").addEventListener("click",exportRestaurantsCSV);
  $("#exportBackup").addEventListener("click",exportBackup);
  $("#importBackupButton").addEventListener("click",()=>$("#importBackupFile").click());
  $("#importBackupFile").addEventListener("change",event=>{
    const file=event.target.files?.[0];
    if(file)importBackupFile(file);
    event.target.value="";
  });

  $("#restaurantTable").addEventListener("click",e=>{
    const open=e.target.closest("[data-open]");
    const edit=e.target.closest("[data-edit]");
    const toggle=e.target.closest("[data-toggle]");
    const del=e.target.closest("[data-delete]");
    if(open){openRestaurantDetail(open.dataset.open);return;}
    if(edit){
      const record=state.restaurants.find(r=>r.id===edit.dataset.edit);
      if(record)openModal(record);
    }
    if(toggle){
      const record=state.restaurants.find(r=>r.id===toggle.dataset.toggle);
      if(record){
        record.status=record.status==="active"?"inactive":"active";
        record.updatedAt=new Date().toISOString();
        logActivity("Restaurant status changed",record.name+" → "+record.status,record.id);
        if(save()){renderAll();notify("Restaurant status updated.");}
      }
    }
    if(del){
      const record=state.restaurants.find(r=>r.id===del.dataset.delete);
      if(record&&confirm(
        `DELETE RESTAURANT?\n\n`+
        `${record.name}\nID: ${record.id}\n\n`+
        `This removes the restaurant from the local demo records. `+
        `Its previous Activity Log entries will remain.\n\nContinue?`
      )){
        state.restaurants=state.restaurants.filter(r=>r.id!==record.id);
        logActivity("Restaurant deleted",record.name,record.id);
        if(save()){renderAll();notify("Restaurant deleted.");}
      }
    }
  });

  $("#clearActivityLog").addEventListener("click",()=>{
    if(!Array.isArray(state.activityLog)||state.activityLog.length===0)return;
    if(!confirm("Clear the complete activity history? This cannot be undone."))return;
    state.activityLog=[];
    if(save()){renderActivityLog();notify("Activity history cleared.");}
  });

  $("#backToRestaurants").addEventListener("click",()=>showView("restaurants"));

  $("#detailEdit").addEventListener("click",()=>{
    const record=state.restaurants.find(r=>r.id===selectedRestaurantId);
    if(record)openModal(record);
  });

  $("#detailToggle").addEventListener("click",()=>{
    const record=state.restaurants.find(r=>r.id===selectedRestaurantId);
    if(!record)return;
    record.status=record.status==="active"?"inactive":"active";
    record.updatedAt=new Date().toISOString();
    logActivity("Restaurant status changed",record.name+" → "+record.status,record.id);
    if(save()){renderAll();renderRestaurantDetail();notify("Restaurant status updated.");}
  });

  $("#detailDelete").addEventListener("click",()=>{
    const record=state.restaurants.find(r=>r.id===selectedRestaurantId);
    if(!record)return;
    if(confirm(
      `DELETE RESTAURANT?\n\n`+
      `${record.name}\nID: ${record.id}\n\n`+
      `This removes the restaurant from local demo records. `+
      `Its previous Activity Log entries will remain.\n\nContinue?`
    )){
      state.restaurants=state.restaurants.filter(r=>r.id!==record.id);
      logActivity("Restaurant deleted",record.name,record.id);
      if(save()){selectedRestaurantId=null;renderAll();showView("restaurants");notify("Restaurant deleted.");}
    }
  });

  $("#planGrid").addEventListener("click",e=>{
    const button=e.target.closest("[data-edit-plan]");if(!button)return;
    const plan=state.plans.find(p=>p.id===button.dataset.editPlan);if(!plan)return;
    const value=prompt(`Set ${plan.name} one-time price in EUR:`,String(plan.price));
    if(value===null)return;
    if(!value.trim()){notify("Price cannot be empty.");return;}
    const price=Number(value);
    if(!Number.isFinite(price)||price<0||price>9999){notify("Enter a valid price between 0 and 9999.");return;}
    const previousPrice=plan.price;
    plan.price=price;
    logActivity("Plan price changed",plan.name+": €"+previousPrice+" → €"+price);
    if(save()){renderAll();notify("Demo plan price updated.");}
  });

  $("#settingsForm").addEventListener("submit",e=>{
    e.preventDefault();
    state.settings={name:$("#settingName").value.trim(),email:$("#settingEmail").value.trim(),currency:$("#settingCurrency").value};
    if(!state.settings.name){notify("Platform name is required.");return;}
    logActivity("Platform settings updated","Platform identity or contact settings changed.");
    if(save()){renderActivityLog();notify("Settings saved.");}
  });

  $("#resetDemo").addEventListener("click",()=>{
    if(!confirm(
      "RESET QMENUFY DEMO DATA?\\n\\n"+
      "This will replace all current demo restaurants, plan prices and platform settings "+
      "with the original sample data.\\n\\n"+
      "Export a JSON backup first if you want to keep your current records.\\n\\n"+
      "This action cannot be undone."
    ))return;
    const previousActivity=Array.isArray(state.activityLog)?state.activityLog:[];
    state=clone(defaults);
    state.activityLog=previousActivity;
    logActivity("Demo data reset","Sample restaurants, plans and settings restored.");
    if(save()){renderAll();showView("overview");notify("Demo data restored.");}
  });

  window.addEventListener("storage",e=>{
    if(e.key===KEY){state=load();renderAll();}
  });

  renderAll();
})();

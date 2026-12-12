const tabs=[...document.querySelectorAll(".account-tab")];
const panels=[...document.querySelectorAll(".account-panel")];
function showPanel(id){
  panels.forEach(panel=>panel.hidden=panel.id!==id);
  tabs.forEach(tab=>{
    const active=tab.dataset.panel===id;
    tab.classList.toggle("active",active);
    tab.setAttribute("aria-selected",String(active));
  });
}
tabs.forEach(tab=>tab.addEventListener("click",()=>showPanel(tab.dataset.panel)));
document.querySelectorAll("[data-show]").forEach(button=>button.addEventListener("click",()=>showPanel(button.dataset.show)));
function previewOnly(formId,feedbackId,message){
  const form=document.getElementById(formId);
  if(!form)return;
  form.addEventListener("submit",event=>{
    event.preventDefault();
    document.getElementById(feedbackId).textContent=message;
    form.reset();
  });
}
previewOnly("login-form","login-feedback","Preview only: sign-in is not connected. No details were saved or sent.");
previewOnly("register-form","register-feedback","Preview only: registration is not connected. No account was created and no details were saved or sent.");
previewOnly("reset-form","reset-feedback","Preview only: password recovery is not connected. No email was sent.");

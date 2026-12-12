const navButtons=[...document.querySelectorAll(".dashboard-nav")];
const sections=[...document.querySelectorAll(".dashboard-section")];
navButtons.forEach(button=>button.addEventListener("click",()=>{
 const target=button.dataset.section;
 navButtons.forEach(item=>{const active=item===button;item.classList.toggle("active",active);if(active)item.setAttribute("aria-current","page");else item.removeAttribute("aria-current");});
 sections.forEach(section=>section.hidden=section.id!=="section-"+target);
}));

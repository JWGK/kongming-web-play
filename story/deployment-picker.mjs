export function renderDeploymentCard(document, button, {name, required=false, selected=false, portraitUrl=null, paintPortrait=null, writeLabel}) {
  const row=document.createElement("div"),portrait=document.createElement("img");
  row.className="preparation-unit";
  portrait.width=64;portrait.height=64;portrait.alt="";
  if(paintPortrait)paintPortrait(portrait);else if(portraitUrl)portrait.src=portraitUrl;
  updateDeploymentCardButton(button,{name,required,selected,writeLabel});
  row.append(portrait,button);
  return row;
}
export function updateDeploymentCardButton(button,{name,required=false,selected=false,atCapacity=false,writeLabel=(node,text)=>{node.textContent=text;}}) {
  button.type="button";
  button.setAttribute("aria-pressed",String(required||selected));
  writeLabel(button,`${name}　${required?"必須":selected?"已選擇":"未選擇"}`);
  if(required||atCapacity)button.disabled=true;
}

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

// Story controllers keep their original option IDs and persisted selection
// arrays. Adapt only the presentation contract, including the early Xinye
// briefing and the later native-source controllers.
export function storyDeploymentView(view) {
  const preparation = view?.preparation;
  if (!preparation || preparation.confirmed === true || !Array.isArray(view.menuOptions)) return view;
  const requiredDefinitions = preparation.requiredDefinitions ?? preparation.fixedDefinitions;
  const selectedSlots = preparation.selectedSlots ?? preparation.selectionSlots;
  if (!Array.isArray(requiredDefinitions) || !Array.isArray(selectedSlots)) return view;
  const confirm = view.menuOptions.find(option => option.id === "confirm" || option.id === "deploy:confirm");
  if (!confirm) return view;
  const options = view.menuOptions.map(option => {
    if (option === confirm) return option;
    const match = /^(?:deploy|member|unit):([0-9]+)$/.exec(option.id);
    const definitionIndex = option.definitionIndex ?? (match ? Number(match[1]) : null);
    if (!Number.isInteger(definitionIndex) || requiredDefinitions.includes(definitionIndex)) return option;
    const selected = selectedSlots.includes(definitionIndex);
    return {...option, definitionIndex, selected, labelJa:option.labelJa.replace(/^[✓○] /,"")};
  });
  if (!options.every(option => option.id === confirm.id ||
      Number.isInteger(option.definitionIndex) && typeof option.selected === "boolean")) return view;
  return {...view,preparation:{...preparation,requiredDefinitions,selectedSlots,
    maxParticipants:preparation.maxParticipants ?? requiredDefinitions.length+selectedSlots.length,
    confirmOptionId:confirm.id},menuOptions:options};
}

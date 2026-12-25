export default function PrintSettings({value,onChange}) {
  const fields=value.split("/");
  function update(index, next) {
    const updated=[...fields];
    updated[index]=next;
    onChange(updated.join("/"));
  }
  const choices=[
    ["Colour",["DEFAULT","MONO","COLOR"]],
    ["Sides",["DEFAULT","SIMPLEX","DUPLEX"]],
    ["Paper",["DEFAULT","A4","A3","LETTER"]]
  ];
  return <fieldset className="grid gap-2"><legend>Print settings</legend>
    {choices.map(([label,options],index)=><label key={label}>{label} <select value={fields[index]} onChange={e=>update(index,e.target.value)}>
      {options.map(option=><option key={option} value={option}>{option==="DEFAULT"?"Printer default":option}</option>)}
    </select></label>)}
    <label>Pages <input required pattern="ALL|[1-9][0-9]{0,4}(-[1-9][0-9]{0,4})?" title="ALL, a page number or a range such as 1-3" value={fields[3]} onChange={e=>update(3,e.target.value.toUpperCase())}/></label>
  </fieldset>;
}

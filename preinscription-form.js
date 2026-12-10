export const availabilityLabels = { weekday_morning:'Entre semana por la mañana', weekday_afternoon:'Entre semana por la tarde', weekend_morning:'Fines de semana por la mañana', weekend_afternoon:'Fines de semana por la tarde', flexible:'Me adapto a cualquier horario' };

export function createDetailsForm(doc, user, saved = {}) {
  const form = doc.createElement('form'); form.className = 'stack preinscription-form';
  const el = (tag, text) => { const e = doc.createElement(tag); if (text) e.textContent = text; return e; };
  const note = text => form.append(el('p', text));
  function field(parent, title, name, value = '', type = 'text', max = 120) {
    const label = el('label', title), input = el(type === 'textarea' ? 'textarea' : 'input');
    if (type !== 'textarea') input.type = type;
    input.name = name; input.value = value; input.maxLength = max; label.append(input); parent.append(label); return input;
  }
  function check(parent, title, name) {
    const label = el('label'); label.className = 'check'; const input = el('input'); input.type = 'checkbox'; input.name = name;
    label.append(input, el('span', title)); parent.append(label); return input;
  }
  form.append(el('h4', '1. Persona de contacto'));
  const contact = field(form, 'Nombre y apellidos', 'contact_name', saved.contact_name || user.user_metadata?.full_name || ''); contact.required = true;
  const email = field(form, 'Correo electrónico de tu cuenta', 'contact_email', user.email || '', 'email'); email.readOnly = true;
  const phone = field(form, 'Teléfono de contacto', 'phone', saved.phone || '', 'tel', 30); phone.required = true; phone.minLength = 6;
  note('Si inscribes a menores, debes ser su madre, padre o tutor legal.');
  form.append(el('h4', '2. ¿Quiénes van a pintar?'));
  note('Los acompañantes que no pinten no cuentan como participantes. Para menores basta el nombre, sin apellidos.');
  const list = el('div'); list.className = 'participant-list'; form.append(list);
  const total = el('p'); total.setAttribute('aria-live', 'polite');
  const add = el('button', 'Añadir participante'); add.type = 'button'; add.className = 'btn btn-secondary btn-small';
  form.append(add, total);
  const rows = [];
  function addParticipant(data = {}, focus = false) {
    if (rows.length >= 30) return;
    const group = el('fieldset'), legend = el('legend'); group.append(legend);
    const name = field(group, 'Nombre', 'participant_name', data.name || '', 'text', 80); name.required = true;
    const age = field(group, 'Edad (años cumplidos)', 'participant_age', data.age ?? '', 'number'); age.min = '0'; age.max = '120'; age.step = '1'; age.required = true;
    const remove = el('button', 'Quitar participante'); remove.type = 'button'; remove.className = 'link-btn'; group.append(remove);
    const row = {group, legend, name, age, remove}; rows.push(row); list.append(group);
    remove.addEventListener('click', () => { rows.splice(rows.indexOf(row), 1); group.remove(); sync(); add.focus(); });
    age.addEventListener('input', sync); sync(); if (focus) name.focus();
  }
  form.append(el('h4', '3. Disponibilidad'));
  note('Marca todas las opciones que te vengan bien. La actividad es gratuita, con fecha pendiente y un máximo de 30 personas por taller.');
  const availability = Object.entries(availabilityLabels).map(([key, text]) => { const input = check(form, text, 'availability'); input.value = key; input.checked = saved.availability?.includes(key) || false; return input; });
  const minorsArea = el('fieldset'); minorsArea.append(el('legend', '4. Acompañamiento de menores'));
  const label = el('label', '¿Tienes previsto acompañarles durante el taller?'), accompaniment = el('select'); accompaniment.name = 'accompaniment';
  for (const [value,text] of [['','Selecciona una opción'],['yes','Sí'],['no','No'],['undecided','Todavía no lo sé']]) { const o=el('option',text);o.value=value;accompaniment.append(o); }
  accompaniment.value = saved.accompaniment || ''; label.append(accompaniment); minorsArea.append(label);
  minorsArea.append(el('p', 'Las familias están invitadas a acompañar a los menores, aunque también podrán participar sin acompañante cuando contemos con los monitores y el equipo organizador necesarios.'));
  const guardian = check(minorsArea, 'Confirmo que soy su madre, padre o tutor legal.', 'guardian'); guardian.checked = saved.guardian === true; form.append(minorsArea);
  form.append(el('h4', '5. Adaptaciones o necesidades especiales (opcional)'));
  const needs = field(form, '¿Hay alguna adaptación o necesidad especial que debamos tener en cuenta?', 'needs', saved.needs || '', 'textarea', 1500); needs.rows = 4;
  note('Cuéntanos qué podemos hacer para facilitar tu participación o la de la persona que inscribes. No es necesario indicar diagnósticos ni aportar informes médicos.');
  const needsConsent = check(form, 'Autorizo expresamente a la organización a utilizar esta información, que puede revelar datos de salud, únicamente para preparar las adaptaciones del taller. Si corresponde a otra persona adulta, tengo su autorización.', 'needs_consent');
  const consentLabel = needsConsent.parentElement;
  const syncNeeds = () => { const present = Boolean(needs.value.trim()); consentLabel.hidden = !present; needsConsent.required = present; }; needs.addEventListener('input', syncNeeds); syncNeeds();
  const accepted = check(form, 'He leído la información de privacidad y solicito el tratamiento de los datos para gestionar esta preinscripción. Soy mayor de edad. Entiendo que no garantiza una plaza ni implica hacerme socio.', 'accepted'); accepted.required = true;
  const privacy = el('a', 'Consultar privacidad'); privacy.href = 'privacidad.html#preinscripciones'; privacy.target = '_blank'; privacy.rel = 'noopener'; form.append(privacy);
  note('Cuando tengamos una fecha propuesta, contactaremos contigo para confirmar tu disponibilidad y plaza.');
  function sync() {
    rows.forEach((r, i) => { r.legend.textContent = 'Participante ' + (i + 1); r.remove.disabled = rows.length === 1; });
    total.textContent = 'Total de participantes: ' + rows.length; add.disabled = rows.length >= 30;
    const minors = rows.some(r => r.age.value !== '' && Number(r.age.value) < 18); minorsArea.hidden = !minors; accompaniment.required = minors; guardian.required = minors;
  }
  add.addEventListener('click', () => addParticipant({}, true));
  for (const attendee of saved.attendees?.length ? saved.attendees : [{}]) addParticipant(attendee);
  return { form, read() {
    if (!availability.some(i => i.checked)) throw new Error('Marca al menos una opción de disponibilidad.');
    const attendees = rows.map(r => ({name:r.name.value.trim(),age:Number(r.age.value)}));
    if (attendees.some(a => !a.name)) throw new Error('Indica el nombre de cada participante.');
    const minors = attendees.filter(a => a.age < 18).length;
    return { participants:attendees.length, minors, accepted:accepted.checked, details:{contact_name:contact.value.trim(),phone:phone.value.trim(),attendees,availability:availability.filter(i=>i.checked).map(i=>i.value),accompaniment:minors ? accompaniment.value : null,guardian:minors ? guardian.checked : false,needs:needs.value.trim(),needs_consent:Boolean(needs.value.trim() && needsConsent.checked)} };
  }};
}

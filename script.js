const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('nav');
function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
}
menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
document.addEventListener('focusin', event => {
  if (!nav.contains(event.target) && !menu.contains(event.target)) closeMenu();
});

function setupPhotos(container, count, showPhoto) {
  let current = 0;
  function show(index) {
    current = (index + count) % count;
    showPhoto(current);
  }
  container.querySelector('.prev').onclick = () => show(current - 1);
  container.querySelector('.next').onclick = () => show(current + 1);
  container.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(current - 1);
    if (event.key === 'ArrowRight') show(current + 1);
  });
  let start;
  container.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  container.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(50, Math.abs(end.clientY - start.clientY))) {
      show(current + (dx < 0 ? 1 : -1));
    }
    start = null;
  });
  return show;
}

const hero = document.querySelector('.hero');
if (hero) {
  const scenes = hero.querySelectorAll('.scenes img');
  const dots = hero.querySelectorAll('.dots button');
  const show = setupPhotos(hero, scenes.length, index => {
    scenes.forEach((photo, i) => {
      photo.classList.toggle('current', index === i);
      photo.setAttribute('aria-hidden', String(index !== i));
      dots[i].setAttribute('aria-pressed', String(index === i));
    });
  });
  dots.forEach((dot, index) => dot.onclick = () => show(index));
  show(0);
}

const viewer = document.querySelector('dialog');
if (viewer) {
  const thumbnails = document.querySelectorAll('.thumb');
  const image = viewer.querySelector('img');
  const caption = viewer.querySelector('figcaption');
  const show = setupPhotos(viewer, thumbnails.length, index => {
    const photo = thumbnails[index].querySelector('img');
    image.src = photo.src;
    image.alt = photo.alt;
    caption.textContent = photo.alt;
  });
  thumbnails.forEach((link, index) => {
    link.onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      show(index);
      viewer.showModal();
    };
  });
  viewer.querySelector('.dismiss').onclick = () => viewer.close();
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
}

const planner = document.querySelector('.quick, #request');
if (planner) setupPlanner(planner);

function setupPlanner(form) {
  const {checkin, checkout, guests, rooms} = form.elements;
  const fullForm = form.id === 'request';
  const estimate = form.querySelector('.estimate');
  const chatOption = form.querySelector('#chat-option');
  const chatLink = chatOption?.querySelector('a');
  const hotelChat = chatLink?.href;
  const nightlyRate = 3500;
  const day = 86400000;
  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  });
  const money = amount => 'KSh ' + amount.toLocaleString('en-KE');
  function today() {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return values.year + '-' + values.month + '-' + values.day;
  }
  function nextDay(date) {
    return new Date(Date.parse(date) + day).toISOString().slice(0, 10);
  }
  if (!fullForm) {
    const [remove, add] = form.querySelectorAll('.counter button');
    remove.onclick = () => {
      guests.stepDown();
      update();
    };
    add.onclick = () => {
      guests.stepUp();
      update();
    };
    for (const field of [checkin, checkout]) {
      field.addEventListener('click', () => {
        // Let the browser use its own date picker on mobile and desktop.
        if (field.showPicker && navigator.userActivation?.isActive) field.showPicker();
      });
    }
  }
  if (fullForm) {
    const query = new URLSearchParams(location.search);
    for (const field of [checkin, checkout, guests]) {
      const value = query.get(field.name);
      if (value) field.value = value;
    }
    if (!guests.validity.valid) guests.value = '1';
    if (checkin.value < today()) checkin.value = '';
    if (checkout.value <= (checkin.value || today())) checkout.value = '';
    setupRequest(form);
  }
  function update() {
    checkin.min = today();
    checkout.min = nextDay(checkin.value || checkin.min);
    if (!fullForm) {
      form.querySelector('.counter button').disabled = !(guests.valueAsNumber > 1);
      for (const field of [checkin, checkout]) {
        const label = field.closest('.quick-field').querySelector('.selection');
        label.textContent = field.value ? dateLabel.format(field.valueAsDate) : 'Select date';
      }
      return;
    }
    const nights = (checkout.valueAsNumber - checkin.valueAsNumber) / day;
    const roomCount = rooms.valueAsNumber;
    if (chatOption) chatOption.hidden = true;
    if (!(nights > 0) || !checkin.validity.valid || !checkout.validity.valid || !rooms.validity.valid) {
      estimate.textContent = money(nightlyRate) + ' per room per night';
      return;
    }
    const total = document.createElement('strong');
    total.textContent = 'Estimated total ' + money(nights * roomCount * nightlyRate);
    const breakdown = nights + (nights === 1 ? ' night' : ' nights') + ' × ' +
      roomCount + (roomCount === 1 ? ' room' : ' rooms') + ' × ' + money(nightlyRate);
    estimate.replaceChildren(breakdown, total);
    if (!chatLink || !guests.validity.valid) return;

    const arrival = dateLabel.format(checkin.valueAsDate);
    const departure = dateLabel.format(checkout.valueAsDate);
    const roomType = roomCount === 1 ? 'Standard Room' : 'Standard Rooms';
    const party = guests.value + (guests.valueAsNumber === 1 ? ' guest' : ' guests');
    const message = [
      'Hello Berakhah Bright Stay,',
      'Do you have ' + roomCount + ' ' + roomType + ' available for ' + party + '?',
      'Check-in: ' + arrival,
      'Check-out: ' + departure,
      'Website estimate: ' + money(nights * roomCount * nightlyRate) + ', payable on arrival.',
      'Please confirm availability and the total price. Thank you.'
    ].join('\n');
    chatLink.href = hotelChat + '?text=' + encodeURIComponent(message);
    chatOption.hidden = false;
  }
  checkin.addEventListener('change', () => {
    if (checkout.value && checkout.value <= checkin.value) checkout.value = '';
    update();
  });
  for (const field of [checkin, checkout, guests, rooms]) {
    field?.addEventListener('input', update);
  }
  window.addEventListener('pageshow', update);
  form.addEventListener('submit', event => {
    update();
    if (!form.reportValidity()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  update();
}

function setupRequest(form) {
  const phone = form.elements.phone;
  const email = form.elements.email;
  const submit = form.querySelector('button[type=submit]');
  const error = form.querySelector('.error');
  const success = document.querySelector('#success');
  function preferredContact() {
    const method = form.elements.contact.value;
    const byEmail = method === 'Email';
    document.querySelector('#phone-label span').textContent = method + ' number';
    for (const field of [phone, email]) {
      field.disabled = field === phone ? byEmail : !byEmail;
      field.required = !field.disabled;
      field.closest('label').hidden = field.disabled;
    }
  }
  function checkPhone() {
    const digits = phone.value.replace(/\D/g, '');
    const valid = /^\+?[\d\s().-]+$/.test(phone.value.trim()) && digits.length >= 7 && digits.length <= 15;
    phone.setCustomValidity(phone.value && !valid ? 'Enter a phone number with 7 to 15 digits.' : '');
  }
  form.querySelectorAll('input[name=contact]').forEach(radio => {
    radio.addEventListener('change', preferredContact);
  });
  phone.addEventListener('input', checkPhone);
  preferredContact();
  window.addEventListener('pageshow', preferredContact);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    checkPhone();
    if (submit.disabled || !form.reportValidity()) return;
    const data = new FormData(form);
    data.set('stay_estimate', form.querySelector('.estimate').innerText);
    const controls = [...form.elements].filter(field => !field.disabled);
    controls.forEach(field => field.disabled = true);
    submit.textContent = 'Sending…';
    error.textContent = '';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        body: data,
        headers: {Accept: 'application/json'},
        signal: controller.signal
      });
      if (!response.ok) throw new Error('Submission failed');
      form.hidden = true;
      form.previousElementSibling.hidden = true;
      success.hidden = false;
      success.focus();
    } catch {
      error.textContent = 'We couldn’t verify delivery. Your details are still here. Please try again or contact reception on WhatsApp.';
    } finally {
      clearTimeout(timeout);
      controls.forEach(field => field.disabled = false);
      submit.textContent = 'Request to Book';
    }
  });
}

// Brave Steps Paediatric Therapy: enquiry form.
// Posts the form as JSON to the coms.bravesteps.net webhook
(function () {
  var ENDPOINT = 'https://coms.bravesteps.net/webhook/c2c46b41-e857-4744-a353-dc8a531a3713-brave-steps/';

  var form = document.getElementById('enquiry-form');
  if (!form) return;
  var wrap = document.getElementById('enquiry-form-wrap');
  var sent = document.getElementById('enquiry-sent');
  var nameOut = document.getElementById('enquiry-name');
  var errorOut = document.getElementById('enquiry-error');
  var submit = document.getElementById('enquiry-submit');
  // Form sections and "What happens next" lists, one per request type
  var sections = document.querySelectorAll('[data-type]');
  var labels = { 'New enquiry': 'Send enquiry', 'Follow-up appointment': 'Request appointment' };

  function value(name) {
    var el = form.elements[name];
    return el ? String(el.value || '').trim() : '';
  }

  function checked(name) {
    var el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : '';
  }

  // Show only the fields and next steps for the chosen request type. A disabled
  // fieldset is skipped by validation, so hidden required fields don't block sending.
  function requestType() {
    return checked('type') || 'New enquiry';
  }

  function showSection() {
    var type = requestType();
    Array.prototype.forEach.call(sections, function (section) {
      var active = section.getAttribute('data-type') === type;
      section.hidden = !active;
      if (section.tagName === 'FIELDSET') section.disabled = !active;
    });
    submit.textContent = labels[type];
  }

  // Follow-up dates can't be in the past
  function today() {
    var d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }
  form.elements.date.min = today();

  function payload() {
    var type = requestType();
    var isNew = type === 'New enquiry';
    return {
      request_type: type,
      name: value('pname'),
      email: value('email'),
      phone: value('phone'),
      child_name: value('cname'),
      location: value('clinic'),
      // New enquiry only
      child_age: isNew ? value('age') : '',
      contactvia: isNew ? checked('contact') : '',
      comment: isNew ? value('help') : '',
      funding: isNew ? value('ndis') : '',
      heard_about: isNew ? value('heard') : '',
      // Follow-up appointment only
      preferred_date: isNew ? '' : value('date'),
      preferred_time: isNew ? '' : checked('time'),
      message: isNew ? '' : value('msg'),
      website: value('website'),
      consent: form.elements.consent.checked,
      source: 'bravesteps.com.au',
      page: window.location.href
    };
  }

  function setBusy(busy) {
    submit.disabled = busy;
    submit.textContent = busy ? 'Sending\u2026' : labels[requestType()];
  }

  function showError(message) {
    errorOut.textContent = message;
    errorOut.hidden = false;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errorOut.hidden = true;
    var data = payload();
    setBusy(true);

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function () {
        nameOut.textContent = data.name ? data.name.split(' ')[0] : 'there';
        form.reset();
        showSection();
        wrap.hidden = true;
        sent.hidden = false;
        sent.setAttribute('tabindex', '-1');
        sent.focus();
      })
      .catch(function () {
        showError('Sorry, your enquiry could not be sent. Please check your connection and try again.');
      })
      .then(function () {
        setBusy(false);
      });
  });

  form.addEventListener('change', function (e) {
    if (e.target.name === 'type') showSection();
  });
  showSection();

  document.getElementById('enquiry-reset').addEventListener('click', function () {
    sent.hidden = true;
    wrap.hidden = false;
  });
})();

const enquiry = document.querySelector('#public-enquiry');
const outcome = document.querySelector('#enquiry-status');
enquiry.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = enquiry.querySelector('button[type=submit]');
  submit.disabled = true;
  outcome.textContent = 'Submitting…';
  const data = Object.fromEntries(new FormData(enquiry));
  data.members = data.members === '' ? null : Number(data.members);
  try {
    const response = await fetch('/public-enquiries', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(data)
    });
    if (!response.ok) throw new Error();
    enquiry.reset();
    outcome.textContent = 'Request received. TrainerX will follow up using the email you provided.';
  } catch {
    outcome.textContent = 'Your request could not be submitted. Please try again or email support.';
  } finally {
    submit.disabled = false;
  }
});

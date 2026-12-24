document.addEventListener('DOMContentLoaded', initApp);

/* =========================================
   UTM TRACKING
========================================= */

const UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content'
];

function initUtmTracking() {
  const params = new URLSearchParams(window.location.search);

  // Check whether the current URL contains any UTM parameter
  const hasUtmParams = UTM_KEYS.some(key => params.has(key));

  if (!hasUtmParams) return;

  // Save the latest UTM values for this browsing session
  UTM_KEYS.forEach(key => {
    if (params.has(key)) {
      sessionStorage.setItem(key, params.get(key) || '');
    }
  });
}

function getUtmData() {
  return Object.fromEntries(
    UTM_KEYS.map(key => [
      key,
      sessionStorage.getItem(key) || ''
    ])
  );
}


/* =========================================
   APP INITIALIZATION
========================================= */

function initApp() {
  initUtmTracking();
  initForm();
  initDesktopDropdowns();
  initMobileNavigation();
  initSearchToggle();
  initThankYouMessage();
}

const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyHxSfF5t4qpUMeZFhJBNgPTegriJGNJEDo9NPViKKaBdnpZFyc4c5UruvKoLBZhR4kVg/exec';


/* =========================================
   FORM INITIALIZATION
========================================= */

function initForm() {
  const form = document.getElementById('profile-form');
  const mobileInput = document.getElementById('mobile');

  if (!form || !mobileInput) return;

  mobileInput.addEventListener('input', handleMobileInput);

  form.addEventListener('submit', handleFormSubmit);
}



function initThankYouMessage() {
  const heading = document.getElementById('thank-you-heading');
  const message = document.getElementById('thank-you-message');

  // Run only on Thank You page
  if (!heading || !message) return;

  const status = sessionStorage.getItem('eligibilityStatus');

  if (status === 'eligible') {
    heading.textContent = "You're One Step Closer to Your Scholarship!";

    message.textContent =
      'Based on the information shared, your profile meets our minimum eligibility criteria. Our admissions counsellor will connect with you shortly to guide you through the scholarship and admission process.';

  } else {
    heading.textContent = "Thank You for Sharing Your Profile!";

    message.textContent =
      'Our admissions counsellor will connect with you shortly to assess your scholarship eligibility and guide you through the next steps.';
  }
}



/* =========================================
   MOBILE NUMBER INPUT
========================================= */

function handleMobileInput(event) {
  event.target.value = event.target.value
    .replace(/\D/g, '')
    .slice(0, 10);
}


/* =========================================
   FORM VALIDATION
========================================= */

function validateForm(form, mobileInput) {
  const errorMessage = document.getElementById('form-error');

  if (errorMessage) {
    errorMessage.textContent = '';
  }

  if (!form.checkValidity()) {
    form.reportValidity();
    return false;
  }

  if (!/^[6-9]\d{9}$/.test(mobileInput.value)) {
    if (errorMessage) {
      errorMessage.textContent =
        'Please enter a valid 10-digit mobile number.';
    }

    mobileInput.focus();
    return false;
  }

  return true;
}


/* =========================================
   FORM SUBMISSION
========================================= */

async function handleFormSubmit(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const mobileInput = document.getElementById('mobile');
  const submitButton = form.querySelector('.submit-button');
  const errorMessage = document.getElementById('form-error');

  if (!validateForm(form, mobileInput)) return;

  const formData = Object.fromEntries(
    new FormData(form).entries()
  );
  // Attach UTM parameters to lead data
  Object.assign(formData, getUtmData());

  // =========================================
  // ELIGIBILITY CHECK
  // =========================================

  const getScore = (value) => {
    if (value === undefined || value.trim() === '') {
      return null;
    }

    const score = Number(value);
    return Number.isFinite(score) ? score : null;
  };

  // Academic scores
  const class10 = getScore(formData.class10);
  const class12 = getScore(formData.class12);
  const graduation = getScore(formData.graduation);

  // Entrance exam scores
  const cat = getScore(formData.cat);
  const xat = getScore(formData.xat);
  const mat = getScore(formData.mat);
  const cmat = getScore(formData.cmat);
  const gmat = getScore(formData.gmat);

  // Academic eligibility: all three must match
  const academicEligible =
    class10 !== null && class10 >= 85 &&
    class12 !== null && class12 >= 85 &&
    graduation !== null && graduation >= 60;

  // Entrance exam eligibility: any one must match
  const examEligible =
    (cat !== null && cat >= 70) ||
    (xat !== null && xat >= 70) ||
    (mat !== null && mat >= 85) ||
    (cmat !== null && cmat >= 85) ||
    (gmat !== null && gmat >= 90);

  // Final eligibility
  const eligible = academicEligible || examEligible;

  console.log('Academic Eligibility:', academicEligible);
  console.log('Entrance Exam Eligibility:', examEligible);
  console.log('FINAL ELIGIBILITY:', eligible ? 'ELIGIBLE' : 'NOT ELIGIBLE');

  // Save eligibility status for Thank You page
  sessionStorage.setItem(
    'eligibilityStatus',
    eligible ? 'eligible' : 'not-eligible'
  );

  // =========================================
  // FORM SUBMISSION
  // =========================================

  submitButton.disabled = true;
  submitButton.textContent = 'SUBMITTING...';

  if (errorMessage) {
    errorMessage.textContent = '';
  }

  // 1. LeadSquared submission
  // Failure here must not stop Google Sheets submission.
  try {
    const lsqResponse = await fetch('/lsq-submit.php', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(formData)
    });

    const lsqResult = await lsqResponse.json();

    if (!lsqResponse.ok || !lsqResult.success) {
      throw new Error(
        lsqResult.message || 'LeadSquared submission failed'
      );
    }

    console.log('LeadSquared submission successful:', lsqResult);

  } catch (lsqError) {
    console.error('LeadSquared submission failed:', lsqError);
  }

  // 2. Google Sheets submission
  // Always attempt independently, regardless of LeadSquared result.
  try {
    await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify(formData)
    });

    console.log('Google Sheets submission request sent');

  } catch (sheetError) {
    console.error('Google Sheets submission failed:', sheetError);
  }

  // 3. Redirect to Thank You page
  window.location.href = 'thank-you.html';
}

/* =========================================
   THANK YOU SECTION
========================================= */

function showThankYou() {
  const formSection = document.getElementById('profile-form-section');
  const thankYouSection = document.getElementById('thank-you-section');

  if (!formSection || !thankYouSection) return;

  formSection.hidden = true;
  thankYouSection.hidden = false;

  // Hide header and intro only on Thank You state
  document.body.classList.add('thank-you-mode');

  // Start viewport from the Thank You strip
  thankYouSection.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}



/* =========================================
   DESKTOP DROPDOWN NAVIGATION
========================================= */

function initDesktopDropdowns() {
  const navGroups = document.querySelectorAll('.nav-group');

  if (!navGroups.length) return;

  navGroups.forEach(group => {
    const trigger = group.querySelector('.nav-link');
    const panel = group.querySelector('.dropdown-panel');

    if (!trigger || !panel) return;

    // Click functionality
    trigger.addEventListener('click', () => {
      const isOpen =
        trigger.getAttribute('aria-expanded') === 'true';

      closeAllDesktopDropdowns();

      if (!isOpen) {
        trigger.setAttribute('aria-expanded', 'true');
        panel.classList.remove('hidden');
      }
    });

    // Hover functionality
    group.addEventListener('mouseenter', () => {
      if (!window.matchMedia('(min-width: 1024px)').matches) return;

      closeAllDesktopDropdowns();

      trigger.setAttribute('aria-expanded', 'true');
      panel.classList.remove('hidden');
    });

    group.addEventListener('mouseleave', () => {
      trigger.setAttribute('aria-expanded', 'false');
      panel.classList.add('hidden');
    });
  });

  // Close dropdown when clicking outside
  document.addEventListener('click', event => {
    if (!event.target.closest('.nav-group')) {
      closeAllDesktopDropdowns();
    }
  });

  // Close dropdown with Escape
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeAllDesktopDropdowns();
    }
  });
}


function closeAllDesktopDropdowns() {
  document.querySelectorAll('.nav-group').forEach(group => {
    const trigger = group.querySelector('.nav-link');
    const panel = group.querySelector('.dropdown-panel');

    if (!trigger || !panel) return;

    trigger.setAttribute('aria-expanded', 'false');
    panel.classList.add('hidden');
  });
}


/* =========================================
   MOBILE NAVIGATION
========================================= */

function initMobileNavigation() {
  const toggle = document.getElementById('mobile-menu-toggle');
  const menu = document.getElementById('mobile-menu');

  const openIcon = document.getElementById('menu-open-icon');
  const closeIcon = document.getElementById('menu-close-icon');

  if (!toggle || !menu) return;

  // Main mobile menu toggle
  toggle.addEventListener('click', () => {
    const isOpen =
      toggle.getAttribute('aria-expanded') === 'true';

    toggle.setAttribute('aria-expanded', String(!isOpen));

    menu.classList.toggle('hidden', isOpen);

    openIcon?.classList.toggle('hidden', !isOpen);
    closeIcon?.classList.toggle('hidden', isOpen);
  });

  // Mobile submenu toggles
  document.querySelectorAll('.mobile-submenu-toggle').forEach(button => {
    button.addEventListener('click', () => {
      const submenuId = button.getAttribute('aria-controls');
      const submenu = document.getElementById(submenuId);

      if (!submenu) return;

      const isOpen =
        button.getAttribute('aria-expanded') !== 'true';

      button.setAttribute('aria-expanded', String(isOpen));

      submenu.classList.toggle('hidden', !isOpen);

      const indicator = button.querySelector('span');

      if (indicator) {
        indicator.textContent = isOpen ? '−' : '+';
      }
    });
  });

  // Reset mobile menu when switching to desktop
  window.addEventListener('resize', () => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      menu.classList.add('hidden');

      toggle.setAttribute('aria-expanded', 'false');

      openIcon?.classList.remove('hidden');
      closeIcon?.classList.add('hidden');
    }
  });

}


/* =========================================
   SEARCH FUNCTIONALITY
========================================= */

function initSearchToggle() {
  const toggle = document.getElementById('search-toggle');
  const panel = document.getElementById('site-search');
  const input = document.getElementById('site-search-input');

  if (!toggle || !panel) return;

  // Open and close search
  toggle.addEventListener('click', () => {
    const isOpen =
      toggle.getAttribute('aria-expanded') === 'true';

    toggle.setAttribute('aria-expanded', String(!isOpen));

    panel.classList.toggle('hidden', isOpen);

    if (!isOpen) {
      input?.focus();
    }
  });

  // Close search with Escape
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      toggle.setAttribute('aria-expanded', 'false');
      panel.classList.add('hidden');
    }
  });
}

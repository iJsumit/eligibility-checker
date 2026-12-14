
/* =========================================
   JAIPURIA PROFILE FORM
   Main JavaScript
========================================= */

document.addEventListener('DOMContentLoaded', initApp);


/* =========================================
   APP INITIALIZATION
========================================= */

function initApp() {
  initForm();
  initDesktopDropdowns();
  initMobileNavigation();
  initSearchToggle();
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

  try {
    submitButton.disabled = true;
    submitButton.textContent = 'SUBMITTING...';

    await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify(formData)
    });

    showThankYou();

  } catch (error) {
    console.error('Form submission error:', error);

    if (errorMessage) {
      errorMessage.textContent =
        'Unable to submit your details. Please try again.';
    }

    submitButton.disabled = false;
    submitButton.innerHTML =
      'SUBMIT YOUR PROFILE <span aria-hidden="true">→</span>';
  }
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

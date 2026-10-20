document.addEventListener('DOMContentLoaded', function () {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const loginTab = document.getElementById('loginTab');
  const registerTab = document.getElementById('registerTab');
  const authModal = document.getElementById('authModal');
  const closeAuthButton = document.getElementById('closeAuth') || document.querySelector('.close-auth');
  const publicProfile = document.getElementById('publicProfile');
  const publicAuthActions = document.getElementById('publicAuthActions');
  const publicProfileName = document.getElementById('publicProfileName');
  const publicProfileAvatar = document.getElementById('publicProfileAvatar');
  const publicLogoutButton = document.getElementById('publicLogoutButton');
  const authMessage = document.getElementById('authMessage');

  if (!loginForm || !registerForm || !loginTab || !registerTab || !authModal || !closeAuthButton) {
    return;
  }

  function switchTab(tab) {
    const showingLogin = tab === 'login';

    loginForm.classList.toggle('hidden', !showingLogin);
    registerForm.classList.toggle('hidden', showingLogin);
    loginTab.classList.toggle('active', showingLogin);
    registerTab.classList.toggle('active', !showingLogin);
  }

  loginTab.addEventListener('click', function () {
    switchTab('login');
  });

  registerTab.addEventListener('click', function () {
    switchTab('register');
  });

  document.querySelectorAll('[data-auth-open]').forEach(function (button) {
    button.addEventListener('click', function (event) {
      event.preventDefault();
      clearMessage();
      openAuth();
      switchTab(button.dataset.authOpen || 'login');
    });
  });

  document.querySelectorAll('.terms-link').forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      window.location.href = link.getAttribute('href');
    });
  });

  closeAuthButton.addEventListener('click', closeAuth);

  authModal.addEventListener('click', function (event) {
    if (event.target === authModal) {
      closeAuth();
    }
  });

  if (publicProfile && publicAuthActions) {
    loginForm.addEventListener('submit', loginPublicUser);
    registerForm.addEventListener('submit', registerPublicUser);
    publicLogoutButton?.addEventListener('click', logoutPublicUser);
    restorePublicSession();
  } else {
    loginForm.addEventListener('submit', function (event) {
      event.preventDefault();
      alert('Login submitted successfully.');
    });

    registerForm.addEventListener('submit', function (event) {
      event.preventDefault();
      alert('Registration submitted successfully.');
      registerForm.reset();
      switchTab('login');
    });
  }

  authModal.style.display = 'none';
  authModal.classList.remove('active');
  authModal.setAttribute('aria-hidden', 'true');

  async function restorePublicSession() {
    try {
      const response = await fetch('/api/account/me', {
        credentials: 'include'
      });
      if (response.status === 401) {
        return;
      }
      const data = await response.json();
      if (!response.ok || !data.authenticated || !data.user) {
        throw new Error(data.message || 'Unable to restore your account session.');
      }
      setPublicUser(data.user);
    } catch (error) {
      console.error('Public account session check failed:', error);
      showMessage('Unable to check your sign-in status. You can still browse the website.', 'error');
    }
  }

  async function loginPublicUser(event) {
    event.preventDefault();
    clearMessage();
    const submitButton = loginForm.querySelector('[type="submit"]');
    setSubmitting(submitButton, true);

    try {
      const response = await fetch('/api/account/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: document.getElementById('loginEmail').value.trim(),
          password: document.getElementById('loginPassword').value
        })
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.user) {
        showMessage(data.message || 'Unable to sign in.', 'error');
        return;
      }
      setPublicUser(data.user);
      loginForm.reset();
      closeAuth();
    } catch (error) {
      console.error('Public account login error:', error);
      showMessage('Unable to connect to the KPS server. Please try again.', 'error');
    } finally {
      setSubmitting(submitButton, false);
    }
  }

  async function registerPublicUser(event) {
    event.preventDefault();
    clearMessage();
    const submitButton = registerForm.querySelector('[type="submit"]');
    setSubmitting(submitButton, true);

    try {
      const response = await fetch('/api/account/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          firstName: document.getElementById('registerFirstName').value.trim(),
          lastName: document.getElementById('registerLastName').value.trim(),
          email: document.getElementById('registerEmail').value.trim(),
          password: document.getElementById('registerPassword').value
        })
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.user) {
        showMessage(data.message || 'Unable to create your account.', 'error');
        return;
      }
      setPublicUser(data.user);
      registerForm.reset();
      closeAuth();
    } catch (error) {
      console.error('Public account registration error:', error);
      showMessage('Unable to connect to the KPS server. Please try again.', 'error');
    } finally {
      setSubmitting(submitButton, false);
    }
  }

  async function logoutPublicUser() {
    publicLogoutButton.disabled = true;
    try {
      const response = await fetch('/api/account/logout', {
        method: 'POST',
        credentials: 'include'
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to log out.');
      }
      setPublicUser(null);
    } catch (error) {
      console.error('Public account logout error:', error);
      alert(error.message || 'Unable to log out. Please try again.');
    } finally {
      publicLogoutButton.disabled = false;
    }
  }

  function setPublicUser(user) {
    const signedIn = Boolean(user);
    publicAuthActions.classList.toggle('hidden', signedIn);
    publicProfile.classList.toggle('hidden', !signedIn);
    if (signedIn) {
      const name = user.name || user.email;
      publicProfileName.textContent = name;
      publicProfileAvatar.textContent = name.trim().charAt(0).toUpperCase() || 'U';
    }
  }

  function setSubmitting(button, submitting) {
    if (button) {
      button.disabled = submitting;
      if (!button.dataset.originalText) {
        button.dataset.originalText = button.textContent;
      }
      button.textContent = submitting ? 'Please wait...' : button.dataset.originalText;
    }
  }

  function showMessage(message, type) {
    if (authMessage) {
      authMessage.textContent = message;
      authMessage.className = `form-message ${type}`;
    }
  }

  function clearMessage() {
    if (authMessage) {
      authMessage.textContent = '';
      authMessage.className = 'form-message';
    }
  }
});

function openAuth() {
  const authModal = document.getElementById('authModal');

  if (authModal) {
    authModal.style.display = 'block';
    authModal.classList.add('active');
    authModal.setAttribute('aria-hidden', 'false');
  }
}

function closeAuth() {
  const authModal = document.getElementById('authModal');

  if (authModal) {
    authModal.style.display = 'none';
    authModal.classList.remove('active');
    authModal.setAttribute('aria-hidden', 'true');
  }
}

function togglePassword(id) {
  const input = document.getElementById(id);

  if (input) {
    input.type = input.type === 'password' ? 'text' : 'password';
  }
}

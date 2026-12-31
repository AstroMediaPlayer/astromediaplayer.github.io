(function () {
  'use strict';

  var SUPABASE_URL = 'https://lzindgdugremjjwfikxd.supabase.co';
  var PUBLISHABLE_KEY = 'sb_publishable_6uHNsOpSSbcQ3i5LApzRSw_DcXs-fD9';
  var accessToken = null;

  var statusEl = document.getElementById('status');
  var detailsEl = document.getElementById('details');
  var clientNameEl = document.getElementById('client-name');
  var clientLogoEl = document.getElementById('client-logo');
  var redirectHostEl = document.getElementById('redirect-host');
  var scopeListEl = document.getElementById('scope-list');
  var signinFormEl = document.getElementById('signin-form');
  var emailEl = document.getElementById('email');
  var passwordEl = document.getElementById('password');
  var allowEl = document.getElementById('allow');
  var denyEl = document.getElementById('deny');
  var errorEl = document.getElementById('error');

  var params = new URLSearchParams(location.search);
  var requestId = params.get('request');

  function showError(message) {
    if (errorEl) {
      errorEl.textContent = message;
    }
  }

  function clearError() {
    if (errorEl) {
      errorEl.textContent = '';
    }
  }

  function isHttpsUrl(value) {
    try {
      return new URL(value).protocol === 'https:';
    } catch (e) {
      return false;
    }
  }

  function isSafeRedirect(value) {
    if (typeof value !== 'string' || !value) {
      return false;
    }
    var url;
    try {
      url = new URL(value);
    } catch (e) {
      return false;
    }
    if (url.protocol === 'https:') {
      return true;
    }
    if (url.protocol === 'http:') {
      return (
        url.hostname === 'localhost' ||
        url.hostname === '127.0.0.1' ||
        url.hostname === '[::1]' ||
        url.hostname === '::1'
      );
    }
    if (
      url.protocol === 'javascript:' ||
      url.protocol === 'data:' ||
      url.protocol === 'vbscript:' ||
      url.protocol === 'file:' ||
      url.protocol === 'blob:'
    ) {
      return false;
    }
    return true;
  }

  function handleRedirect(data) {
    var redirectUrl =
      data && typeof data.redirect_url === 'string' ? data.redirect_url : '';
    if (!redirectUrl || !isSafeRedirect(redirectUrl)) {
      showError('The response did not include a safe redirect.');
      return;
    }
    location.assign(redirectUrl);
  }

  async function loadRequest(id) {
    try {
      var response = await fetch(
        SUPABASE_URL +
          '/functions/v1/mcp-oauth/request?request=' +
          encodeURIComponent(id)
      );
      if (!response.ok) {
        showError('Could not load this connection request.');
        return;
      }
      var data = await response.json();

      if (typeof data.client_name === 'string' && data.client_name) {
        clientNameEl.textContent = data.client_name;
      }
      if (typeof data.redirect_host === 'string' && data.redirect_host) {
        redirectHostEl.textContent = data.redirect_host;
      }
      if (detailsEl) {
        detailsEl.textContent = '';
        if (typeof data.client_uri === 'string' && isHttpsUrl(data.client_uri)) {
          try {
            detailsEl.textContent = new URL(data.client_uri).href;
          } catch (e) {
            detailsEl.textContent = '';
          }
        }
      }
      if (clientLogoEl) {
        clientLogoEl.removeAttribute('src');
        clientLogoEl.hidden = true;
        if (typeof data.logo_uri === 'string' && isHttpsUrl(data.logo_uri)) {
          try {
            var logoUrl = new URL(data.logo_uri);
            if (logoUrl.protocol === 'https:') {
              clientLogoEl.src = logoUrl.href;
              if (typeof data.client_name === 'string') {
                clientLogoEl.alt = data.client_name;
              }
              clientLogoEl.hidden = false;
            }
          } catch (e) {
            clientLogoEl.hidden = true;
          }
        }
      }
      if (scopeListEl) {
        scopeListEl.textContent = '';
        if (Array.isArray(data.scopes)) {
          data.scopes.forEach(function (scope) {
            if (scope && typeof scope.label === 'string' && scope.label) {
              var item = document.createElement('li');
              item.textContent = scope.label;
              scopeListEl.appendChild(item);
            }
          });
        }
      }
      if (statusEl) {
        statusEl.textContent = 'Sign in to continue.';
      }
    } catch (e) {
      showError('Could not load this connection request.');
    }
  }

  async function sendDecision(decision) {
    clearError();
    if (!requestId) {
      showError('Missing connection request.');
      return;
    }
    if (decision === 'allow' && !accessToken) {
      showError('Please sign in first.');
      return;
    }
    var body = { request: requestId, decision: decision };
    if (decision === 'allow') {
      body.access_token = accessToken;
    }
    try {
      var response = await fetch(SUPABASE_URL + '/functions/v1/mcp-oauth/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!response.ok) {
        showError('Could not record your decision. Please try again.');
        return;
      }
      var data = await response.json();
      handleRedirect(data);
    } catch (e) {
      showError('Could not record your decision. Please try again.');
    } finally {
      accessToken = null;
    }
  }

  if (signinFormEl) {
    signinFormEl.addEventListener('submit', async function (event) {
      event.preventDefault();
      clearError();
      var email = emailEl.value;
      var password = passwordEl.value;
      try {
        var response = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
          method: 'POST',
          headers: {
            apikey: PUBLISHABLE_KEY,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email: email, password: password })
        });
        if (!response.ok) {
          showError('Sign-in failed. Check your email and password and try again.');
          return;
        }
        var data = await response.json();
        if (typeof data.access_token !== 'string' || !data.access_token) {
          showError('Sign-in failed. Please try again.');
          return;
        }
        accessToken = data.access_token;
        if (allowEl) {
          allowEl.hidden = false;
        }
        if (statusEl) {
          statusEl.textContent = 'Signed in. Allow this connection?';
        }
      } catch (e) {
        showError('Sign-in failed. Please try again.');
      } finally {
        passwordEl.value = '';
      }
    });
  }

  if (allowEl) {
    allowEl.addEventListener('click', function () {
      sendDecision('allow');
    });
  }
  if (denyEl) {
    denyEl.addEventListener('click', function () {
      sendDecision('deny');
    });
  }

  if (!requestId) {
    showError('Missing connection request.');
    if (statusEl) {
      statusEl.textContent = 'Could not load this connection request.';
    }
    return;
  }

  loadRequest(requestId);
})();

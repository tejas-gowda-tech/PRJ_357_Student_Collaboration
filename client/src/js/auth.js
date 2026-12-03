const AUTH_API = 'http://localhost:3000/api/auth';
const authModal = document.getElementById('authModal');
const loginForm = document.getElementById('modalLoginForm');
const signupForm = document.getElementById('modalSignupForm');
const mobileSignupForm = document.getElementById('mobileSignupForm');
const verifyPhoneSignupForm = document.getElementById('verifyPhoneSignupForm');
const verifySignupForm = document.getElementById('verifySignupForm');
const forgotPasswordForm = document.getElementById('forgotPasswordForm');
const resetPasswordForm = document.getElementById('resetPasswordForm');
const modalMessage = document.getElementById('modalMessage');
const authHeading = document.getElementById('authHeading');
const authDescription = document.getElementById('authDescription');
const authTabs = document.getElementById('authTabs');
const authForms = [loginForm, signupForm, mobileSignupForm, verifyPhoneSignupForm, verifySignupForm, forgotPasswordForm, resetPasswordForm];

function openModal(view) {
    authModal.style.display = 'flex';
    authTabs.hidden = view === 'forgot';
    const activeForm = view === 'signup' ? signupForm : loginForm;
    showForm(activeForm);
    const isSignup = view === 'signup';
    document.getElementById('tabLogin').setAttribute('aria-selected', String(!isSignup));
    document.getElementById('tabSignup').setAttribute('aria-selected', String(isSignup));
    document.getElementById('tabLogin').tabIndex = isSignup ? -1 : 0;
    document.getElementById('tabSignup').tabIndex = isSignup ? 0 : -1;
    authHeading.textContent = isSignup ? 'Create your account' : 'Welcome back';
    authDescription.textContent = isSignup
        ? 'Enter your email to receive a verification code.'
        : 'Sign in with your username and password.';
    modalMessage.style.color = '';
    modalMessage.textContent = '';
    activeForm.querySelector('input').focus();
}

function showForm(activeForm) {
    authForms.forEach(form => {
        form.hidden = form !== activeForm;
        form.setAttribute('aria-hidden', String(form !== activeForm));
    });
}

function showStep(form, heading, description, tabsHidden = true) {
    showForm(form);
    authTabs.hidden = tabsHidden;
    authHeading.textContent = heading;
    authDescription.textContent = description;
    modalMessage.style.color = '';
    modalMessage.textContent = '';
    form.querySelector('input').focus();
}

function storeSession(data) {
    sessionStorage.setItem('token', data.token);
    sessionStorage.setItem('userId', data.user.id);
    sessionStorage.setItem('userRole', data.user.role);
    sessionStorage.setItem('username', data.user.username);
    window.location.reload();
}

async function postAuth(path, body) {
    const response = await fetch(`${AUTH_API}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
        throw new Error('The server returned an unexpected response. Restart the updated backend and try again.');
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
    return data;
}

document.getElementById('navLoginBtn').addEventListener('click', event => {
    event.preventDefault();
    openModal('login');
});

document.getElementById('navSignupBtn').addEventListener('click', event => {
    event.preventDefault();
    openModal('signup');
});

document.getElementById('closeModal').addEventListener('click', () => {
    authModal.style.display = 'none';
    modalMessage.textContent = '';
});

document.getElementById('tabLogin').addEventListener('click', () => openModal('login'));
document.getElementById('tabSignup').addEventListener('click', () => openModal('signup'));

loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = loginForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const data = await postAuth('login', {
            username: document.getElementById('loginUsername').value.trim(),
            password: document.getElementById('loginPassword').value
        });
        storeSession(data);
    } catch (error) {
        modalMessage.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

signupForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = signupForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const email = document.getElementById('signupEmail').value.trim();
        const data = await postAuth('signup', {
            username: document.getElementById('signupUsername').value.trim(),
            email,
            password: document.getElementById('signupPassword').value
        });
        document.getElementById('verifySignupEmail').value = email;
        showStep(verifySignupForm, 'Verify your email', data.message);
        document.getElementById('signupOtp').focus();
    } catch (error) {
        modalMessage.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

document.getElementById('mobileSignupLink').addEventListener('click', () => {
    showStep(mobileSignupForm, 'Create your account', 'We will text a verification code to your mobile number.', false);
});

document.getElementById('backToEmailSignup').addEventListener('click', () => {
    showStep(signupForm, 'Create your account', 'Enter your email to receive a verification code.', false);
});

mobileSignupForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = mobileSignupForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const phoneNumber = document.getElementById('mobileSignupPhone').value.trim();
        const data = await postAuth('signup-phone', {
            username: document.getElementById('mobileSignupUsername').value.trim(),
            phoneNumber,
            password: document.getElementById('mobileSignupPassword').value
        });
        document.getElementById('verifySignupPhone').value = phoneNumber;
        showStep(verifyPhoneSignupForm, 'Verify your mobile number', data.message);
        document.getElementById('phoneSignupOtp').focus();
    } catch (error) {
        modalMessage.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

verifyPhoneSignupForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = verifyPhoneSignupForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const data = await postAuth('verify-phone-signup', {
            phoneNumber: document.getElementById('verifySignupPhone').value,
            code: document.getElementById('phoneSignupOtp').value.trim()
        });
        storeSession(data);
    } catch (error) {
        modalMessage.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

document.getElementById('resendPhoneSignupOtp').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
        const data = await postAuth('resend-phone-otp', {
            phoneNumber: document.getElementById('verifySignupPhone').value
        });
        modalMessage.style.color = '#8ef0bf';
        modalMessage.textContent = data.message;
    } catch (error) {
        modalMessage.style.color = '';
        modalMessage.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

document.getElementById('backToMobileSignup').addEventListener('click', () => {
    showStep(mobileSignupForm, 'Create your account', 'We will text a verification code to your mobile number.', false);
});

verifySignupForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = verifySignupForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const data = await postAuth('verify-signup', {
            email: document.getElementById('verifySignupEmail').value,
            otp: document.getElementById('signupOtp').value.trim()
        });
        storeSession(data);
    } catch (error) {
        modalMessage.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

document.getElementById('resendSignupOtp').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
        const data = await postAuth('resend-signup-otp', {
            email: document.getElementById('verifySignupEmail').value
        });
        modalMessage.style.color = '#8ef0bf';
        modalMessage.textContent = data.message;
    } catch (error) {
        modalMessage.style.color = '';
        modalMessage.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

document.getElementById('backToSignup').addEventListener('click', () => {
    showStep(signupForm, 'Create your account', 'Enter your email to receive a verification code.', false);
});

document.getElementById('forgotPasswordLink').addEventListener('click', () => {
    document.getElementById('forgotEmail').value = '';
    showStep(forgotPasswordForm, 'Reset your password', 'We will send a one-time code to your account email.');
});

document.getElementById('backToLogin').addEventListener('click', () => openModal('login'));

forgotPasswordForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = forgotPasswordForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const email = document.getElementById('forgotEmail').value.trim();
        const data = await postAuth('forgot-password', { email });
        document.getElementById('resetEmail').value = email;
        showStep(resetPasswordForm, 'Choose a new password', data.message);
        document.getElementById('resetOtp').focus();
    } catch (error) {
        modalMessage.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

resetPasswordForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = resetPasswordForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const data = await postAuth('reset-password', {
            email: document.getElementById('resetEmail').value,
            otp: document.getElementById('resetOtp').value.trim(),
            password: document.getElementById('resetPassword').value
        });
        openModal('login');
        modalMessage.style.color = '#8ef0bf';
        modalMessage.textContent = data.message;
    } catch (error) {
        modalMessage.style.color = '';
        modalMessage.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

document.getElementById('backToForgotPassword').addEventListener('click', () => {
    document.getElementById('forgotEmail').value = document.getElementById('resetEmail').value;
    showStep(forgotPasswordForm, 'Reset your password', 'We will send a one-time code to your account email.');
});

document.getElementById('navLogoutBtn').addEventListener('click', () => {
    ['token', 'userId', 'userRole', 'username'].forEach(key => sessionStorage.removeItem(key));
    window.location.reload();
});

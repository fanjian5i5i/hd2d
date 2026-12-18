import { createFarmerPreviewDataUrl } from '../assets/PixelTextures';
import type { PlayerGender, SaveData, UserProfile } from '../game/SaveState';
import { onLangChange, t, toggleLang } from '../i18n/translations';
import {
  fetchCurrentSession,
  loginAccount,
  registerAccount,
} from '../services/FarmApi';

export interface AuthSuccessPayload {
  user: UserProfile;
  save: SaveData | null;
  savedAt: string | null;
  isNewAccount: boolean;
}

export class AuthOverlay {
  private readonly overlay: HTMLElement;
  private readonly loginTabBtn: HTMLButtonElement;
  private readonly registerTabBtn: HTMLButtonElement;
  private readonly form: HTMLFormElement;
  private readonly usernameInput: HTMLInputElement;
  private readonly passwordInput: HTMLInputElement;
  private readonly farmNameInput: HTMLInputElement;
  private readonly registerFields: HTMLElement;
  private readonly maleBtn: HTMLButtonElement;
  private readonly femaleBtn: HTMLButtonElement;
  private readonly errorEl: HTMLElement;
  private readonly submitBtn: HTMLButtonElement;

  private mode: 'login' | 'register' = 'login';
  private selectedGender: PlayerGender = 'male';
  private busy = false;
  private visible = true;

  constructor(private readonly onAuthenticated: (payload: AuthSuccessPayload) => void) {
    this.overlay = this.requireEl('auth-overlay');
    this.loginTabBtn = this.requireEl('auth-tab-login') as HTMLButtonElement;
    this.registerTabBtn = this.requireEl('auth-tab-register') as HTMLButtonElement;
    this.form = this.requireEl('auth-form') as HTMLFormElement;
    this.usernameInput = this.requireEl('auth-username') as HTMLInputElement;
    this.passwordInput = this.requireEl('auth-password') as HTMLInputElement;
    this.farmNameInput = this.requireEl('auth-farm-name') as HTMLInputElement;
    this.registerFields = this.requireEl('auth-register-fields');
    this.maleBtn = this.requireEl('gender-male-btn') as HTMLButtonElement;
    this.femaleBtn = this.requireEl('gender-female-btn') as HTMLButtonElement;
    this.errorEl = this.requireEl('auth-error');
    this.submitBtn = this.requireEl('auth-submit-btn') as HTMLButtonElement;

    // Render crisp pixel-art previews for Male & Female farmer cards
    const maleImg = this.requireEl('preview-male') as HTMLImageElement;
    const femaleImg = this.requireEl('preview-female') as HTMLImageElement;
    maleImg.src = createFarmerPreviewDataUrl('male');
    femaleImg.src = createFarmerPreviewDataUrl('female');

    this.loginTabBtn.addEventListener('click', () => this.setMode('login'));
    this.registerTabBtn.addEventListener('click', () => this.setMode('register'));
    this.maleBtn.addEventListener('click', () => this.setGender('male'));
    this.femaleBtn.addEventListener('click', () => this.setGender('female'));

    const langBtn = document.getElementById('auth-lang-btn');
    langBtn?.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleLang();
    });
    onLangChange(() => {
      this.setMode(this.mode);
    });

    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.handleSubmit();
    });

    this.setMode('login');
  }

  isOpen(): boolean {
    return this.visible;
  }

  show(mode: 'login' | 'register' = 'login'): void {
    this.visible = true;
    this.setMode(mode);
    this.errorEl.textContent = '';
    this.passwordInput.value = '';
    this.overlay.classList.add('visible');
  }

  hide(): void {
    this.visible = false;
    this.overlay.classList.remove('visible');
  }

  async tryRestoreSession(): Promise<boolean> {
    const res = await fetchCurrentSession();
    if (!res) {
      this.show('login');
      return false;
    }
    this.hide();
    this.onAuthenticated({
      user: res.user,
      save: res.save,
      savedAt: res.savedAt,
      isNewAccount: false,
    });
    return true;
  }

  private setMode(mode: 'login' | 'register'): void {
    this.mode = mode;
    this.loginTabBtn.classList.toggle('active', mode === 'login');
    this.registerTabBtn.classList.toggle('active', mode === 'register');
    this.registerFields.classList.toggle('visible', mode === 'register');
    this.passwordInput.autocomplete =
      mode === 'register' ? 'new-password' : 'current-password';
    this.submitBtn.textContent =
      mode === 'register' ? t('auth.submitRegister') : t('auth.submitLogin');
    this.errorEl.textContent = '';
  }

  private setGender(gender: PlayerGender): void {
    this.selectedGender = gender;
    this.maleBtn.classList.toggle('active', gender === 'male');
    this.maleBtn.setAttribute('aria-pressed', gender === 'male' ? 'true' : 'false');
    this.femaleBtn.classList.toggle('active', gender === 'female');
    this.femaleBtn.setAttribute('aria-pressed', gender === 'female' ? 'true' : 'false');
  }

  private async handleSubmit(): Promise<void> {
    if (this.busy) return;
    const username = this.usernameInput.value.trim();
    const password = this.passwordInput.value;
    const farmName = this.farmNameInput.value.trim() || 'Meadowvale Farm';

    if (username.length < 2) {
      this.errorEl.textContent = t('auth.errUsername');
      return;
    }
    if (password.length < 4) {
      this.errorEl.textContent = t('auth.errPassword');
      return;
    }

    this.busy = true;
    this.submitBtn.disabled = true;
    this.errorEl.textContent = '';

    try {
      if (this.mode === 'register') {
        const res = await registerAccount({
          username,
          password,
          gender: this.selectedGender,
          farmName,
        });
        this.hide();
        this.onAuthenticated({
          user: res.user,
          save: res.save,
          savedAt: res.savedAt,
          isNewAccount: true,
        });
      } else {
        const res = await loginAccount({ username, password });
        this.hide();
        this.onAuthenticated({
          user: res.user,
          save: res.save,
          savedAt: res.savedAt,
          isNewAccount: false,
        });
      }
    } catch (err) {
      this.errorEl.textContent = err instanceof Error ? err.message : t('auth.errSignIn');
    } finally {
      this.busy = false;
      this.submitBtn.disabled = false;
    }
  }

  private requireEl(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing auth element #${id}`);
    return el;
  }
}

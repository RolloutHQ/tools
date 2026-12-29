// The parts of Google Identity Services (https://accounts.google.com/gsi/client) this app uses.
interface GoogleCredentialResponse {
  credential: string;
}

interface Window {
  google?: {
    accounts: {
      id: {
        initialize(config: {
          client_id: string;
          callback: (response: GoogleCredentialResponse) => void;
          nonce?: string;
          auto_select?: boolean;
          use_fedcm_for_button?: boolean;
        }): void;
        disableAutoSelect(): void;
        renderButton(
          parent: HTMLElement,
          options: { type?: string; theme?: string; size?: string; text?: string; shape?: string }
        ): void;
      };
    };
  };
}

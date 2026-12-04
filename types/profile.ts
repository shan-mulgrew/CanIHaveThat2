export interface UserProfile {
  name: string;
  carriesEpiPen: boolean;
  emergencyContactName: string;
  emergencyContactPhone: string;
  // Free text, e.g. reaction severity or other medical info for responders.
  medicalNotes: string;
}

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  carriesEpiPen: false,
  emergencyContactName: '',
  emergencyContactPhone: '',
  medicalNotes: '',
};

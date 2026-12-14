type AdminPasswordChecklistProps = {
  password: string;
  confirmation?: string;
};

function Rule({
  label,
  valid,
  started,
}: {
  label: string;
  valid: boolean;
  started: boolean;
}) {
  return (
    <li
      className={`flex items-center gap-2 text-xs ${
        valid ? "text-green-700" : started ? "text-red-600" : "text-gray-500"
      }`}
    >
      <span aria-hidden="true" className="w-4 text-center font-bold">
        {valid ? "✓" : started ? "×" : "○"}
      </span>
      {label}
    </li>
  );
}

export function isAdminPasswordValid(password: string) {
  return (
    password.length >= 8 &&
    /\d/.test(password) &&
    /[^A-Za-z0-9\s]/.test(password)
  );
}

export default function AdminPasswordChecklist({
  password,
  confirmation,
}: AdminPasswordChecklistProps) {
  const started = password.length > 0;
  const hasMatchCheck = confirmation !== undefined;

  return (
    <ul aria-live="polite" className="mt-2 space-y-1">
      <Rule
        label="Minimal 8 karakter"
        valid={password.length >= 8}
        started={started}
      />
      <Rule
        label="Mengandung minimal 1 angka"
        valid={/\d/.test(password)}
        started={started}
      />
      <Rule
        label="Mengandung minimal 1 karakter khusus (simbol)"
        valid={/[^A-Za-z0-9\s]/.test(password)}
        started={started}
      />
      {hasMatchCheck && (
        <Rule
          label="Konfirmasi password cocok"
          valid={
            confirmation.length > 0 &&
            confirmation === password &&
            isAdminPasswordValid(password)
          }
          started={confirmation.length > 0}
        />
      )}
    </ul>
  );
}

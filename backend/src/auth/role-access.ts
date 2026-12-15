const INACTIVE_STATES = new Set([
  'inactivo',
  'bloqueado',
  'deshabilitado',
  'inactive',
  'blocked',
]);

export function hasActiveRole(role: any): boolean {
  return (
    Boolean(role) &&
    role.D_E_L_E_T_E_D !== true &&
    role.estado?.D_E_L_E_T_E_D !== true &&
    ![role.estado?.nombre, role.estado?.ambito].some((value) =>
      INACTIVE_STATES.has(
        String(value ?? '')
          .trim()
          .toLowerCase(),
      ),
    )
  );
}

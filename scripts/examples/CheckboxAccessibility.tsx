import { useState } from "react";
import CheckboxWithLabel from "@manueldev25/ui-launch-native/CheckboxWithLabel";

export default function CheckboxAccessibility() {
  const [accepted, setAccepted] = useState(false);
  return (
    <CheckboxWithLabel
      label="Acepto las condiciones"
      value={accepted}
      onValueChange={setAccepted}
      accessibilityLabel="Aceptar las condiciones de reserva"
      accessibilityHint="Necesario para continuar"
      testID="booking-terms"
    />
  );
}

import OTPInput from "@manueldev25/ui-launch-native/OTPInput";

export default function OTPExample() {
  return <OTPInput length={6} onComplete={(code) => console.log(code)} />;
}

import RangeSlider from "@manueldev25/ui-launch-native/RangeSlider";

export default function RangeSliderMinimum() {
  return (
    <RangeSlider
      minValue={53}
      maxValue={303}
      step={5}
      initialStartValue={83}
      initialEndValue={203}
      onValueChange={(start, end) => console.log(start, end)}
    />
  );
}

import ClosableChip from "@manueldev25/ui-launch-native/ClosableChip";

export default function ClosableChipExample() {
  return (
    <ClosableChip id="filter" text="Filter" onClose={(id) => console.log(id)} />
  );
}

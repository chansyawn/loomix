import { RecordImage } from "../omnidex/record-image";

export function BirthdayAvatar({
  avatar,
  className,
}: {
  avatar: string | null;
  className: string;
}) {
  return (
    <RecordImage
      key={avatar}
      image={avatar}
      name=""
      inset="none"
      background="none"
      fallback="icon"
      className={className}
    />
  );
}

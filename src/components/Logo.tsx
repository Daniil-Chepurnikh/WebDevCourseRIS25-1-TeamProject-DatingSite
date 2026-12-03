import { Link } from "react-router-dom";
import Icon from "./Icon";

export default function Logo() {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark">
        <Icon name="heart" size={18} />
      </span>
      близко
    </Link>
  );
}

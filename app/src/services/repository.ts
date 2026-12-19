import axios from "axios";
import ROUTES from "../constants/routes";

export async function getReleaseTag() {
  const { data } = await axios.get(ROUTES.REPOSITORY.RELEASE);

  return data;
}

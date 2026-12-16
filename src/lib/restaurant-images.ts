import brunch from "@/assets/food-brunch.jpg";
import dessert from "@/assets/food-dessert.jpg";
import mezze from "@/assets/food-mezze.jpg";
import pasta from "@/assets/food-pasta.jpg";
import pizza from "@/assets/food-pizza.jpg";
import ramen from "@/assets/food-ramen.jpg";
import steak from "@/assets/food-steak.jpg";
import sushi from "@/assets/food-sushi.jpg";
import tacos from "@/assets/food-tacos.jpg";
import wine from "@/assets/food-wine.jpg";
import bistro from "@/assets/interior-bistro.jpg";
import yappasHqBirthday from "@/assets/yappas-hq-birthday.jpg";

/** Keys stored in Firestore `coverPhoto` / check-in photos → bundled URLs. */
const IMAGE_KEYS: Record<string, string> = {
  "food-brunch": brunch,
  "food-dessert": dessert,
  "food-mezze": mezze,
  "food-pasta": pasta,
  "food-pizza": pizza,
  "food-ramen": ramen,
  "food-steak": steak,
  "food-sushi": sushi,
  "food-tacos": tacos,
  "food-wine": wine,
  "interior-bistro": bistro,
  "yappas-hq": yappasHqBirthday,
};

/** True for the HQ cover key or legacy Lovable/filename references to the birthday photo. */
function isYappasHqImageRef(image: string): boolean {
  return image === "yappas-hq" || /yappas-hq-birthday/i.test(image);
}

/** Resolve a Firestore image key or absolute/relative URL for display. Empty stays empty. */
export function resolveRestaurantImage(image: string): string {
  if (!image) return "";
  // HQ must use the bundled asset — never a Lovable `/__l5e/...` path or bare key.
  if (isYappasHqImageRef(image)) return yappasHqBirthday;
  if (image.startsWith("http://") || image.startsWith("https://") || image.startsWith("/")) {
    return image;
  }
  return IMAGE_KEYS[image] ?? image;
}

import { FoodSearchScreen } from "@/components/food-log/food-search-screen";

type Props = {
  searchParams: Promise<{ barcode?: string }>;
};

export default async function FoodSearchPage({ searchParams }: Props) {
  const { barcode } = await searchParams;
  return <FoodSearchScreen initialBarcode={barcode} />;
}

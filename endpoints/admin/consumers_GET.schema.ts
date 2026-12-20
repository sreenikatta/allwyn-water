import superjson from "superjson";

export type ConsumerRow = {
  id: number;
  plotNo: string;
  name: string;
  phone: string | null;
  loginCode: string;
  monthlyTariff: number;
  active: boolean;
  openingBalance: number;
  outstanding: number;
  credit: number;
};

export type OutputType = { consumers: ConsumerRow[] };

export const getAdminConsumers = async (init?: RequestInit): Promise<OutputType> => {
  const result = await fetch(`/_api/admin/consumers`, { method: "GET", ...init });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};

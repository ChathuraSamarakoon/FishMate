import { Redirect } from 'expo-router';

export default function PaymentGateway() {
  return <Redirect href="/customer/orders" />;
}

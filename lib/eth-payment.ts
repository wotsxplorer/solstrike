// Compatibility shim: the app has migrated from native-ETH to Solana payments.
export {
  evalSolPayment as evalPayment,
  verifySolPayment as verifyEthPayment,
  type SolPaymentResult as EthPaymentResult,
} from "./sol-payment";

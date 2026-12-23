package de.needanapp.myzel.wear.store

import org.junit.Assert.assertNull
import org.junit.Test

class StoreModelTest {
  @Test fun staleCancelAfterOperationClearsIsANoOp() {
    // The UI callback can outlive its visible operation. It must not start a
    // service, touch an uninitialized context or dereference a null operation.
    assertNull(StoreModel.state.value.operation)
    StoreModel.cancel()
    StoreModel.cancel()
    assertNull(StoreModel.state.value.operation)
  }
}

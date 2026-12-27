<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CashController;
use App\Http\Controllers\FieldController;
use App\Http\Controllers\GoodsController;
use App\Http\Controllers\ImportController;
use App\Http\Controllers\LedgerController;
use App\Http\Controllers\LibraryController;
use App\Http\Controllers\LoanController;
use App\Http\Controllers\MoneyController;
use App\Http\Controllers\OfficeController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\PeopleController;
use App\Http\Controllers\ReceiptController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SaleController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\StockController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\VehicleController;
use App\Http\Controllers\WorkController;
use Illuminate\Support\Facades\Route;

Route::get('status', [AuthController::class, 'status']);
Route::post('setup', [AuthController::class, 'setup']);
Route::post('deploy/migrate', [AuthController::class, 'migrate']);
Route::post('login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    // Everyone who is signed in
    Route::post('logout', [AuthController::class, 'logout']);
    Route::post('me/password', [UserController::class, 'ownPassword'])->middleware('throttle:10,1');
    Route::get('me', [AuthController::class, 'me']);
    Route::get('options', [SettingsController::class, 'options']);
    Route::get('overview', [ReportController::class, 'overview']);
    Route::post('me', [UserController::class, 'ownProfile'])->middleware('throttle:20,1');

    // Pages, for the people the CEO gave them to. Everyone may add field work here.
    Route::get('production', [WorkController::class, 'production'])->middleware('access:production');
    Route::post('production', [WorkController::class, 'saveProduction'])->middleware('access:production');
    Route::get('labour', [WorkController::class, 'labour'])->middleware('access:labour');
    Route::post('headcounts', [WorkController::class, 'saveHeadcount'])->middleware('access:labour');
    Route::get('rounds', [FieldController::class, 'rounds'])->middleware('access:rounds');
    Route::get('deliveries', [FieldController::class, 'index'])->middleware('access:deliveries');
    Route::post('deliveries', [FieldController::class, 'saveDelivery'])->middleware('access:deliveries');
    Route::get('deliveries/done', [FieldController::class, 'delivered'])->middleware('access:deliveries');
    Route::get('deliveries/pending', [FieldController::class, 'pending'])->middleware('access:deliveries');
    Route::get('deliveries/{id}', [FieldController::class, 'showDelivery'])->whereNumber('id')->middleware('access:deliveries');
    Route::get('loads', [WorkController::class, 'loads'])->middleware('access:production');
    Route::post('unloads', [StockController::class, 'saveUnload'])->middleware('access:production');
    Route::get('stock', [StockController::class, 'stock'])->middleware('access:production');
    Route::get('challans', [SaleController::class, 'challans'])->middleware('access:sales');
    Route::get('receipts', [ReceiptController::class, 'index'])->middleware('access:dues');
    Route::get('receipts/{id}', [ReceiptController::class, 'show'])->whereNumber('id')->middleware('access:dues');
    Route::get('payments', [PaymentController::class, 'index'])->middleware('access:cash');
    Route::get('documents/{id}', [PaymentController::class, 'document'])->whereNumber('id')->middleware('access:cash');
    Route::get('materials', [FieldController::class, 'materials'])->middleware('access:materials');
    Route::post('materials/move', [FieldController::class, 'saveMove'])->middleware('access:materials');
    Route::get('reports', [ReportController::class, 'reports'])->middleware('access:reports');
    Route::get('export', [ReportController::class, 'export'])->middleware('access:reports');
    Route::get('activity', [ReportController::class, 'activity'])->middleware('access:activity');
    Route::get('areas', [MoneyController::class, 'areas'])->middleware('access:areas');
    Route::get('dues', [MoneyController::class, 'dues'])->middleware('access:dues');
    Route::get('cashbook', [CashController::class, 'day'])->middleware('access:cash');
    Route::get('cashbook/month', [CashController::class, 'month'])->middleware('access:cash');
    Route::get('cashbook/search', [CashController::class, 'search'])->middleware('access:cash');
    Route::get('loans', [LoanController::class, 'index'])->middleware('access:loans');
    Route::get('loans/{id}', [LoanController::class, 'show'])->whereNumber('id')->middleware('access:loans');
    Route::get('phones', [OfficeController::class, 'phones'])->middleware('access:people');
    Route::get('weather', [OfficeController::class, 'weather']);
    Route::get('sales', [SaleController::class, 'index'])->middleware('access:sales');
    Route::get('sales/next', [SaleController::class, 'next'])->middleware('access:sales');
    Route::get('sales/{id}', [SaleController::class, 'show'])->whereNumber('id')->middleware('access:sales');
    Route::get('vehicles', [VehicleController::class, 'index'])->middleware('access:vehicles');
    Route::get('fares', [VehicleController::class, 'fares'])->middleware('access:vehicles');
    Route::get('goods', [GoodsController::class, 'index'])->middleware('access:goods');
    Route::get('library', [LibraryController::class, 'index'])->middleware('access:documents');
    Route::get('files/{id}', [LibraryController::class, 'open'])->whereNumber('id')->middleware('access:goods,documents');
    Route::get('tasks', [TaskController::class, 'index'])->middleware('access:tasks');
    Route::post('tasks/done', [TaskController::class, 'done'])->middleware('access:tasks');
    Route::get('ledger', [LedgerController::class, 'index'])->middleware('access:people');
    Route::get('customers', [LedgerController::class, 'customers'])->middleware('access:people');
    Route::get('parties', [PeopleController::class, 'index'])->middleware('access:people');
    Route::get('parties/{id}', [PeopleController::class, 'show'])->whereNumber('id')->middleware('access:people');
    Route::get('purchases', [WorkController::class, 'purchases'])->middleware('access:purchases');
    Route::get('profit', [MoneyController::class, 'profit'])->middleware('access:profit');
    Route::get('advances', [CashController::class, 'advances'])->middleware('access:advances');

    // Writing and correcting: CEO, manager and accountant. Employees only look at these pages.
    Route::middleware('role:ceo,manager,accountant')->group(function () {
        Route::post('dues/sms', [MoneyController::class, 'sms'])->middleware('access:dues');
        Route::get('entries/{id}', [CashController::class, 'show'])->whereNumber('id')->middleware('access:cash,people,loans,advances,sales');
        Route::post('entries', [CashController::class, 'save'])->middleware('access:cash,sales,people,loans,advances,labour,purchases');
        Route::post('entries/delete', [CashController::class, 'delete'])->middleware('access:cash,sales,people,loans,advances,labour,purchases');
        Route::post('payments', [PaymentController::class, 'save'])->middleware('access:cash');
        Route::post('payments/delete', [PaymentController::class, 'delete'])->middleware('access:cash');
        Route::post('documents/delete', [PaymentController::class, 'deleteDocument'])->middleware('access:cash');
        Route::post('receipts/due', [ReceiptController::class, 'collect'])->middleware('access:dues');
        Route::post('receipts/advance', [ReceiptController::class, 'deposit'])->middleware('access:dues');
        Route::post('receipts/settle', [ReceiptController::class, 'settle'])->middleware('access:dues');
        Route::post('dues/promise', [ReceiptController::class, 'promise'])->middleware('access:dues,people');
        Route::post('deliveries/plan', [FieldController::class, 'planDelivery'])->middleware('access:deliveries,sales');
        Route::post('days/close', [CashController::class, 'close'])->middleware('access:cash');
        Route::post('sales', [SaleController::class, 'save'])->middleware('access:sales');
        Route::post('sales/delete', [SaleController::class, 'delete'])->middleware('access:sales');
        Route::middleware('access:loans')->group(function () {
            Route::post('loans', [LoanController::class, 'save']);
            Route::post('loans/person', [LoanController::class, 'person']);
            Route::post('loans/sms', [LoanController::class, 'message']);
        });
        Route::post('phones', [OfficeController::class, 'savePhone'])->middleware('access:people');
        Route::post('phones/delete', [OfficeController::class, 'deletePhone'])->middleware('access:people');
        Route::middleware('access:vehicles')->group(function () {
            Route::post('vehicles', [VehicleController::class, 'save']);
            Route::post('vehicles/delete', [VehicleController::class, 'delete']);
            Route::post('vehicles/entries', [VehicleController::class, 'saveEntry']);
            Route::post('vehicles/entries/delete', [VehicleController::class, 'deleteEntry']);
            Route::post('fares', [VehicleController::class, 'saveFare']);
            Route::post('fares/delete', [VehicleController::class, 'deleteFare']);
        });
        Route::middleware('access:goods')->group(function () {
            Route::post('goods', [GoodsController::class, 'save']);
            Route::post('goods/move', [GoodsController::class, 'move']);
            Route::post('goods/back', [GoodsController::class, 'giveBack']);
            Route::post('goods/move/delete', [GoodsController::class, 'deleteMove']);
            Route::post('goods/delete', [GoodsController::class, 'delete']);
        });
        Route::middleware('access:documents')->group(function () {
            Route::post('library/folder', [LibraryController::class, 'folder']);
            Route::post('library/upload', [LibraryController::class, 'upload']);
            Route::post('library/rename', [LibraryController::class, 'rename']);
            Route::post('library/move', [LibraryController::class, 'move']);
            Route::post('library/delete', [LibraryController::class, 'delete']);
        });
        Route::post('tasks', [TaskController::class, 'save'])->middleware('access:tasks');
        Route::post('tasks/delete', [TaskController::class, 'delete'])->middleware('access:tasks');
        Route::post('customers', [LedgerController::class, 'saveCustomer'])->middleware('access:people');
        Route::post('parties', [PeopleController::class, 'save'])->middleware('access:people');
        Route::post('parties/delete', [PeopleController::class, 'delete'])->middleware('access:people');
        Route::post('bills', [WorkController::class, 'saveBill'])->middleware('access:purchases,people,labour');
        Route::post('bills/delete', [WorkController::class, 'deleteBill'])->middleware('access:purchases,people,labour');
        Route::post('unloads/delete', [StockController::class, 'deleteUnload'])->middleware('access:production');
        Route::post('stock', [StockController::class, 'change'])->middleware('access:production');
        Route::post('stock/delete', [StockController::class, 'deleteChange'])->middleware('access:production');
        Route::post('production/delete', [WorkController::class, 'deleteProduction'])->middleware('access:production');
        Route::post('headcounts/delete', [WorkController::class, 'deleteHeadcount'])->middleware('access:labour');
        Route::post('rounds', [FieldController::class, 'saveRound'])->middleware('access:rounds');
        Route::post('rounds/delete', [FieldController::class, 'deleteRound'])->middleware('access:rounds');
        Route::post('deliveries/delete', [FieldController::class, 'deleteDelivery'])->middleware('access:deliveries');
        Route::post('materials', [FieldController::class, 'saveMaterial'])->middleware('access:materials');
        Route::post('materials/delete', [FieldController::class, 'deleteMaterial'])->middleware('access:materials');
        Route::post('materials/move/delete', [FieldController::class, 'deleteMove'])->middleware('access:materials');
    });

    Route::middleware('role:ceo')->group(function () {
        Route::post('weather', [OfficeController::class, 'saveWeather']);
        Route::post('days/reopen', [CashController::class, 'reopen']);
        Route::post('parties/merge', [PeopleController::class, 'merge']);
        Route::get('settings', [SettingsController::class, 'show']);
        Route::post('settings', [SettingsController::class, 'save']);
        Route::post('seasons', [SettingsController::class, 'saveSeason']);
        Route::post('categories', [SettingsController::class, 'saveCategory']);
        Route::get('users', [UserController::class, 'index']);
        Route::post('users', [UserController::class, 'save']);
        Route::post('users/credentials', [UserController::class, 'credentials']);
        Route::post('users/delete', [UserController::class, 'delete']);
        Route::post('shifts', [UserController::class, 'saveShift']);
        Route::post('shifts/delete', [UserController::class, 'deleteShift']);
        Route::get('import', [ImportController::class, 'status']);
        Route::post('import', [ImportController::class, 'run']);
        Route::post('import/undo', [ImportController::class, 'undo']);
    });
});

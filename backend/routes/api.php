<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CashController;
use App\Http\Controllers\FieldController;
use App\Http\Controllers\ImportController;
use App\Http\Controllers\MoneyController;
use App\Http\Controllers\PeopleController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SaleController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\WorkController;
use Illuminate\Support\Facades\Route;

Route::get('status', [AuthController::class, 'status']);
Route::post('setup', [AuthController::class, 'setup']);
Route::post('deploy/migrate', [AuthController::class, 'migrate']);
Route::post('login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    // Everyone, employees included. These answers hold no money for employees.
    Route::post('logout', [AuthController::class, 'logout']);
    Route::post('me/password', [UserController::class, 'ownPassword'])->middleware('throttle:10,1');
    Route::get('me', [AuthController::class, 'me']);
    Route::get('options', [SettingsController::class, 'options']);
    Route::get('overview', [ReportController::class, 'overview']);
    Route::get('production', [WorkController::class, 'production']);
    Route::post('production', [WorkController::class, 'saveProduction']);
    Route::get('labour', [WorkController::class, 'labour']);
    Route::post('headcounts', [WorkController::class, 'saveHeadcount']);
    Route::get('rounds', [FieldController::class, 'rounds']);
    Route::get('deliveries', [FieldController::class, 'index']);
    Route::post('deliveries', [FieldController::class, 'saveDelivery']);
    Route::get('materials', [FieldController::class, 'materials']);
    Route::post('materials/move', [FieldController::class, 'saveMove']);

    // The office: CEO, manager and accountant
    Route::middleware('role:ceo,manager,accountant')->group(function () {
        Route::get('reports', [ReportController::class, 'reports']);
        Route::get('export', [ReportController::class, 'export']);
        Route::get('activity', [ReportController::class, 'activity']);
        Route::get('areas', [MoneyController::class, 'areas']);
        Route::get('dues', [MoneyController::class, 'dues']);
        Route::post('dues/sms', [MoneyController::class, 'sms']);
        Route::get('cashbook', [CashController::class, 'day']);
        Route::get('cashbook/month', [CashController::class, 'month']);
        Route::get('entries/{id}', [CashController::class, 'show'])->whereNumber('id');
        Route::post('entries', [CashController::class, 'save']);
        Route::post('entries/delete', [CashController::class, 'delete']);
        Route::post('days/close', [CashController::class, 'close']);
        Route::get('loans', [CashController::class, 'loans']);
        Route::get('sales', [SaleController::class, 'index']);
        Route::get('sales/next', [SaleController::class, 'next']);
        Route::get('sales/{id}', [SaleController::class, 'show'])->whereNumber('id');
        Route::post('sales', [SaleController::class, 'save']);
        Route::post('sales/delete', [SaleController::class, 'delete']);
        Route::get('parties', [PeopleController::class, 'index']);
        Route::get('parties/{id}', [PeopleController::class, 'show'])->whereNumber('id');
        Route::post('parties', [PeopleController::class, 'save']);
        Route::post('parties/delete', [PeopleController::class, 'delete']);
        Route::get('purchases', [WorkController::class, 'purchases']);
        Route::post('bills', [WorkController::class, 'saveBill']);
        Route::post('bills/delete', [WorkController::class, 'deleteBill']);
        Route::post('production/delete', [WorkController::class, 'deleteProduction']);
        Route::post('headcounts/delete', [WorkController::class, 'deleteHeadcount']);
        Route::post('rounds', [FieldController::class, 'saveRound']);
        Route::post('rounds/delete', [FieldController::class, 'deleteRound']);
        Route::post('deliveries/delete', [FieldController::class, 'deleteDelivery']);
        Route::post('materials', [FieldController::class, 'saveMaterial']);
        Route::post('materials/move/delete', [FieldController::class, 'deleteMove']);
    });

    // Owner money and profit: CEO and accountant
    Route::middleware('role:ceo,accountant')->group(function () {
        Route::get('profit', [MoneyController::class, 'profit']);
        Route::get('advances', [CashController::class, 'advances']);
    });

    Route::middleware('role:ceo')->group(function () {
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
